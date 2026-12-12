#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <inttypes.h>
#include <jni.h>
#include <linux/fs.h>
#include <stdbool.h>
#include <stdio.h>
#include <string.h>
#include <sys/file.h>
#include <sys/ioctl.h>
#include <sys/stat.h>
#include <sys/vfs.h>
#include <sys/xattr.h>
#include <unistd.h>

#if defined(__aarch64__)
#define PROBE_ABI "arm64-v8a"
#elif defined(__x86_64__)
#define PROBE_ABI "x86_64"
#else
#error Unsupported Android storage probe ABI
#endif

static const char fixture_prefix[] = "weftext-storage-";
static const char original_bytes[] = "original fixture\n";
static const char collision_bytes[] = "existing target\n";
static const char token_key[] = "user.weftext.storage_probe";
static const char replacement_token[] = "replacement-file-observation";

struct birth_observation {
    struct statx details;
    int error;
};

struct probe_result {
    const char *phase;
    int error;
    uint64_t fs_type;
    struct birth_observation original_birth;
    struct birth_observation reopened_birth;
    struct birth_observation replacement_birth;
    const char *token_phase;
    int token_error;
    bool token_observed;
};

static bool fixture_leaf(const char *leaf) {
    size_t prefix = sizeof(fixture_prefix) - 1;
    if (strlen(leaf) != prefix + 32 || strncmp(leaf, fixture_prefix, prefix) != 0) return false;
    return strspn(leaf + prefix, "0123456789abcdef") == 32;
}

static bool same_object(const struct stat *left, const struct stat *right) {
    return left->st_dev == right->st_dev && left->st_ino == right->st_ino;
}

static int create_file(int dir, const char *leaf, const char *bytes) {
    int fd = openat(dir, leaf, O_RDWR | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
    if (fd < 0) return -1;
    size_t size = strlen(bytes);
    ssize_t count;
    do { count = write(fd, bytes, size); } while (count < 0 && errno == EINTR);
    if (count == (ssize_t)size && fsync(fd) == 0) return fd;
    int error = count >= 0 && count != (ssize_t)size ? EIO : errno;
    close(fd);
    errno = error;
    return -1;
}

static bool absence(int dir, const char *leaf) {
    struct stat observation;
    if (fstatat(dir, leaf, &observation, AT_SYMLINK_NOFOLLOW) == -1) return errno == ENOENT;
    errno = EEXIST;
    return false;
}

static bool failure_is(bool failed, int expected) {
    if (failed) return errno == expected;
    errno = 0;
    return false;
}

static bool exact_bytes(int fd, const char *bytes) {
    char contents[64];
    size_t size = 0;
    for (;;) {
        ssize_t count = pread(fd, contents + size, sizeof(contents) - size, (off_t)size);
        if (count == 0) break;
        if (count == -1 && errno == EINTR) continue;
        if (count < 0) return false;
        size += (size_t)count;
        if (size == sizeof(contents)) break;
    }
    if (size == strlen(bytes) && memcmp(contents, bytes, size) == 0) return true;
    errno = EIO;
    return false;
}

static struct birth_observation birth(int fd) {
    struct birth_observation result = {0};
    if (statx(fd, "", AT_EMPTY_PATH, STATX_BTIME, &result.details) < 0) result.error = errno;
    return result;
}

static const char *compare_birth(const struct birth_observation *left, const struct birth_observation *right) {
    if (left->error || right->error || !(left->details.stx_mask & right->details.stx_mask & STATX_BTIME))
        return "unavailable";
    struct statx_timestamp a = left->details.stx_btime, b = right->details.stx_btime;
    return a.tv_sec == b.tv_sec && a.tv_nsec == b.tv_nsec ? "same" : "different";
}

static bool exact_token(int fd, const char *token) {
    char readback[64];
    ssize_t count = fgetxattr(fd, token_key, readback, sizeof(readback));
    if (count < 0) return false;
    if (count == (ssize_t)strlen(token) && memcmp(readback, token, (size_t)count) == 0) return true;
    errno = EIO;
    return false;
}

static bool install_token(int fd, const char *token) {
    if (fsetxattr(fd, token_key, token, strlen(token), XATTR_CREATE) != 0) return false;
    if (fsetxattr(fd, token_key, "different", 9, XATTR_CREATE) != -1) {
        errno = EIO;
        return false;
    }
    return errno == EEXIST && fsync(fd) == 0 && exact_token(fd, token);
}

static bool token_absent(int fd) {
    if (fgetxattr(fd, token_key, NULL, 0) == -1) return errno == ENODATA;
    errno = EEXIST;
    return false;
}

#define CHECK_OS(condition, name) \
    do { if (!(condition)) { result.phase = name; result.error = errno; goto done; } } while (0)
#define CHECK_FACT(condition, name) \
    do { if (!(condition)) { result.phase = name; goto done; } } while (0)
#define OBSERVE_TOKEN(condition, name) \
    do { if (!result.token_phase && !(condition)) { result.token_phase = name; result.token_error = errno; } } while (0)

static struct probe_result inspect(int root, const char *leaf) {
    struct probe_result result = {0};
    int dir = -1, original = -1, collision = -1, reopened = -1, replacement = -1, attempt = -1;
    struct stat root_fact, directory_fact, original_fact, collision_fact, other_fact;
    struct statfs volume;
    CHECK_FACT(fixture_leaf(leaf), "invalidFixtureName");
    CHECK_OS(fstat(root, &root_fact) == 0 && fstatfs(root, &volume) == 0, "rootFdStat");
    result.fs_type = (uint64_t)volume.f_type;
    CHECK_FACT(S_ISDIR(root_fact.st_mode) && root_fact.st_uid == geteuid() && !(root_fact.st_mode & S_IWOTH),
               "rootFdOwnership");
    CHECK_OS(absence(root, leaf), "initialAbsence");
    CHECK_OS(mkdirat(root, leaf, 0700) == 0 && fsync(root) == 0, "createAndSyncDirectory");
    dir = openat(root, leaf, O_RDONLY | O_NOFOLLOW | O_DIRECTORY | O_CLOEXEC);
    CHECK_OS(dir >= 0 && fstat(dir, &directory_fact) == 0, "openOwnedDirectory");
    CHECK_FACT(directory_fact.st_dev == root_fact.st_dev && directory_fact.st_uid == geteuid() &&
               (directory_fact.st_mode & 0777) == 0700, "ownedChildIdentity");

    original = create_file(dir, "original", original_bytes);
    CHECK_OS(original >= 0 && fstat(original, &original_fact) == 0, "createAndSyncOriginal");
    CHECK_FACT(S_ISREG(original_fact.st_mode) && original_fact.st_nlink == 1 &&
               original_fact.st_dev == directory_fact.st_dev, "originalTypeAndVolume");
    result.original_birth = birth(original);
    const char *original_token = leaf + sizeof(fixture_prefix) - 1;
    OBSERVE_TOKEN(install_token(original, original_token), "createTokenExclusively");
    attempt = openat(dir, "original", O_RDWR | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
    CHECK_OS(failure_is(attempt == -1, EEXIST), "createExclusiveCollision");

    CHECK_OS(flock(original, LOCK_EX | LOCK_NB) == 0, "exclusiveLease");
    attempt = openat(dir, "original", O_RDWR | O_NOFOLLOW | O_CLOEXEC);
    CHECK_OS(attempt >= 0, "independentLeaseDescriptor");
    CHECK_OS(failure_is(flock(attempt, LOCK_EX | LOCK_NB) == -1, EWOULDBLOCK), "competingLease");
    close(attempt);
    attempt = -1;

    collision = create_file(dir, "collision", collision_bytes);
    CHECK_OS(collision >= 0 && fstat(collision, &collision_fact) == 0, "createCollisionTarget");
    CHECK_OS(failure_is(renameat2(dir, "original", dir, "collision", RENAME_NOREPLACE) == -1, EEXIST),
             "renameNoClobberCollision");
    CHECK_OS(fstatat(dir, "original", &other_fact, AT_SYMLINK_NOFOLLOW) == 0 &&
             exact_bytes(original, original_bytes) && exact_bytes(collision, collision_bytes), "collisionReadback");
    CHECK_FACT(same_object(&original_fact, &other_fact), "collisionPreservedOriginalObject");
    CHECK_OS(fstatat(dir, "collision", &other_fact, AT_SYMLINK_NOFOLLOW) == 0, "collisionTargetStat");
    CHECK_FACT(same_object(&collision_fact, &other_fact), "collisionPreservedTargetObject");

    CHECK_OS(renameat2(dir, "original", dir, "published", RENAME_NOREPLACE) == 0 && fsync(dir) == 0 &&
             absence(dir, "original"), "publishAndSync");
    reopened = openat(dir, "published", O_RDONLY | O_NOFOLLOW | O_CLOEXEC);
    CHECK_OS(reopened >= 0 && fstat(reopened, &other_fact) == 0 && exact_bytes(reopened, original_bytes), "reopenPublished");
    CHECK_FACT(same_object(&original_fact, &other_fact), "publishedIsOriginal");
    result.reopened_birth = birth(reopened);
    OBSERVE_TOKEN(exact_token(reopened, original_token), "tokenAfterRename");
    close(original);
    original = -1;
    close(reopened);
    reopened = openat(dir, "published", O_RDONLY | O_NOFOLLOW | O_CLOEXEC);
    CHECK_OS(reopened >= 0 && fstat(reopened, &other_fact) == 0 && exact_bytes(reopened, original_bytes),
             "reopenWithoutOriginalDescriptors");
    CHECK_FACT(same_object(&original_fact, &other_fact), "freshReopenIsOriginal");
    OBSERVE_TOKEN(exact_token(reopened, original_token), "tokenAfterAllFileDescriptorsClosed");

    CHECK_OS(symlinkat("published", dir, "alias") == 0, "createOwnedSymlink");
    attempt = openat(dir, "alias", O_RDONLY | O_NOFOLLOW | O_CLOEXEC);
    CHECK_OS(failure_is(attempt == -1, ELOOP), "rejectSymlink");

    CHECK_OS(renameat2(dir, "published", dir, "retained", RENAME_NOREPLACE) == 0 && fsync(dir) == 0 &&
             absence(dir, "published"), "vacateAndSyncName");
    replacement = create_file(dir, "published", original_bytes);
    CHECK_OS(replacement >= 0 && fsync(dir) == 0 && fstat(replacement, &other_fact) == 0 &&
             exact_bytes(replacement, original_bytes) && exact_bytes(reopened, original_bytes), "recreatedReadback");
    CHECK_FACT(other_fact.st_dev == original_fact.st_dev && !same_object(&original_fact, &other_fact),
               "recreatedNameIsDifferentLiveObject");
    result.replacement_birth = birth(replacement);
    OBSERVE_TOKEN(token_absent(replacement), "sameByteReplacementTokenAbsence");
    OBSERVE_TOKEN(install_token(replacement, replacement_token), "createReplacementTokenExclusively");
    close(replacement);
    replacement = openat(dir, "published", O_RDONLY | O_NOFOLLOW | O_CLOEXEC);
    CHECK_OS(replacement >= 0 && exact_bytes(replacement, original_bytes), "reopenReplacement");
    OBSERVE_TOKEN(exact_token(replacement, replacement_token) && exact_token(reopened, original_token),
                  "independentReadbackOfReplacementAndOriginalTokens");
    result.token_observed = !result.token_phase;

    CHECK_OS(fstatat(root, leaf, &other_fact, AT_SYMLINK_NOFOLLOW) == 0, "cleanupOriginalDirectoryStat");
    CHECK_FACT(same_object(&directory_fact, &other_fact), "cleanupOriginalDirectoryIdentity");
    CHECK_OS(unlinkat(dir, "alias", 0) == 0 && unlinkat(dir, "collision", 0) == 0 &&
             unlinkat(dir, "retained", 0) == 0 && unlinkat(dir, "published", 0) == 0 && fsync(dir) == 0 &&
             unlinkat(root, leaf, AT_REMOVEDIR) == 0 && fsync(root) == 0 && absence(root, leaf), "cleanupAndSyncAbsence");
done:
    if (attempt >= 0) close(attempt);
    if (replacement >= 0) close(replacement);
    if (reopened >= 0) close(reopened);
    if (collision >= 0) close(collision);
    if (original >= 0) close(original);
    if (dir >= 0) close(dir);
    return result;
}

JNIEXPORT jstring JNICALL Java_org_weftext_android_host_NativePrivateStorageProbe_inspect(
        JNIEnv *env, jobject self, jint root, jstring fixture) {
    (void)self;
    const char *leaf = (*env)->GetStringUTFChars(env, fixture, NULL);
    if (!leaf) return NULL;
    struct probe_result result = inspect(root, leaf);
    (*env)->ReleaseStringUTFChars(env, fixture, leaf);

    // This JSON contains process facts and fixed ASCII labels. No author text,
    // persistent identity or encoded handle is exchanged over this JNI method.
    char reply[896];
    snprintf(reply, sizeof(reply), "{\"abi\":\"%s\",\"filesystemType\":\"0x%" PRIx64 "\","
             "\"mechanismsObserved\":%s,\"phase\":\"%s\",\"errno\":%d,"
             "\"originalBirthErrno\":%d,\"reopenedBirthErrno\":%d,\"replacementBirthErrno\":%d,"
             "\"birthAcrossReopen\":\"%s\",\"birthOnReplacement\":\"%s\","
             "\"exclusiveFileTokenObserved\":%s,\"fileTokenPhase\":\"%s\",\"fileTokenErrno\":%d,"
             "\"opaqueIdentity\":\"unmeasured\",\"qualifiedCoreIdentity\":false,\"powerLossVerified\":false}",
             PROBE_ABI, result.fs_type, result.phase ? "false" : "true", result.phase ? result.phase : "complete", result.error,
             result.original_birth.error, result.reopened_birth.error, result.replacement_birth.error,
             compare_birth(&result.original_birth, &result.reopened_birth),
             compare_birth(&result.original_birth, &result.replacement_birth),
             result.token_observed ? "true" : "false",
             result.token_phase ? result.token_phase : result.token_observed ? "complete" : "notMeasured", result.token_error);
    return (*env)->NewStringUTF(env, reply);
}

struct inode_generation {
    bool observed;
    uint64_t device;
    uint64_t inode;
    uint32_t generation;
    int error;
};

struct reopen_result {
    const char *phase;
    int error;
    uint64_t mount_id;
    uint64_t fs_type;
    struct inode_generation original_directory;
    struct inode_generation original_source;
    struct inode_generation replacement_directory;
    struct inode_generation replacement_source;
};

static struct inode_generation query_inode_generation(int fd, const struct stat *facts) {
    struct inode_generation result = {
        .observed = true,
        .device = (uint64_t)facts->st_dev,
        .inode = (uint64_t)facts->st_ino,
    };
    // The UAPI encodes sizeof(long), but ext4 and F2FS return one int.
    _Static_assert(sizeof(int) == sizeof(uint32_t), "Expected a 32-bit kernel generation word");
    int argument[sizeof(long) / sizeof(int)] = {0};
    if (ioctl(fd, FS_IOC_GETVERSION, argument) == -1) result.error = errno;
    else result.generation = (uint32_t)argument[0];
    return result;
}

static void generation_json(char *output, size_t size, const struct inode_generation *fact) {
    if (!fact->observed) {
        snprintf(output, size, "null");
        return;
    }
    char value[16] = "null";
    if (!fact->error) snprintf(value, sizeof(value), "%" PRIu32, fact->generation);
    snprintf(output, size, "{\"device\":%" PRIu64 ",\"inode\":%" PRIu64 ",\"generation\":%s,\"errno\":%d}",
             fact->device, fact->inode, value, fact->error);
}

static bool mount_identity(int fd, uint64_t *identity) {
    struct statx info = {0};
    if (statx(fd, "", AT_EMPTY_PATH, STATX_MNT_ID, &info) < 0) return false;
    if (!(info.stx_mask & STATX_MNT_ID) || info.stx_mnt_id == 0) {
        errno = ENOTSUP;
        return false;
    }
    *identity = info.stx_mnt_id;
    return true;
}

static bool same_mount(int fd, uint64_t root_identity) {
    uint64_t identity;
    if (!mount_identity(fd, &identity)) return false;
    if (identity == root_identity) return true;
    errno = EXDEV;
    return false;
}

static struct reopen_result reopen_probe(int root, const char *leaf, bool seed) {
    struct reopen_result result = {0};
    int dir = -1, source = -1, replacement = -1, replacement_dir = -1;
    struct stat root_fact, dir_fact, source_fact, tied, replacement_dir_fact, replacement_source_fact;
    struct statfs root_fs;
    char directory_token[48], source_token[48], retained[64];
    CHECK_FACT(fixture_leaf(leaf), "invalidFixtureName");
    const char *nonce = leaf + sizeof(fixture_prefix) - 1;
    snprintf(directory_token, sizeof(directory_token), "directory-%s", nonce);
    snprintf(source_token, sizeof(source_token), "source-%s", nonce);
    snprintf(retained, sizeof(retained), "%s-retained", leaf);
    CHECK_OS(fstat(root, &root_fact) == 0 && mount_identity(root, &result.mount_id), "rootFdMount");
    CHECK_OS(fstatfs(root, &root_fs) == 0, "rootFdFilesystem");
    result.fs_type = (uint64_t)root_fs.f_type;
    CHECK_FACT(S_ISDIR(root_fact.st_mode) && root_fact.st_uid == geteuid() && !(root_fact.st_mode & S_IWOTH),
               "rootFdOwnership");
    CHECK_OS(absence(root, retained), "retainedNameAlreadyUsed");
    if (seed) {
        CHECK_OS(absence(root, leaf) && mkdirat(root, leaf, 0700) == 0 && fsync(root) == 0, "createFreshSyntheticRoot");
    }
    dir = openat(root, leaf, O_RDONLY | O_NOFOLLOW | O_DIRECTORY | O_CLOEXEC);
    CHECK_OS(dir >= 0 && fstat(dir, &dir_fact) == 0 && same_mount(dir, result.mount_id), "openSyntheticRoot");
    CHECK_FACT(dir_fact.st_uid == geteuid() && (dir_fact.st_mode & 0777) == 0700, "syntheticRootOwnership");
    if (seed) {
        CHECK_OS(install_token(dir, directory_token), "persistDirectoryToken");
        source = create_file(dir, "source.staged", original_bytes);
        CHECK_OS(source >= 0 && same_mount(source, result.mount_id) && install_token(source, source_token), "persistSourceAndToken");
        CHECK_OS(renameat2(dir, "source.staged", dir, "source.typ", RENAME_NOREPLACE) == 0 && fsync(dir) == 0 &&
                 absence(dir, "source.staged"), "publishAndSyncSource");
        close(source);
        source = -1;
    }

    CHECK_OS(exact_token(dir, directory_token), "reopenExactDirectoryToken");
    source = openat(dir, "source.typ", O_RDONLY | O_NOFOLLOW | O_CLOEXEC | O_NONBLOCK);
    CHECK_OS(source >= 0 && fstat(source, &source_fact) == 0 &&
             same_mount(source, result.mount_id), "reopenSourceFd");
    CHECK_FACT(S_ISREG(source_fact.st_mode) && source_fact.st_uid == geteuid() &&
               source_fact.st_nlink == 1, "reopenSourceOwnership");
    CHECK_OS(exact_bytes(source, original_bytes) && exact_token(source, source_token), "reopenExactSourceAndToken");
    result.original_directory = query_inode_generation(dir, &dir_fact);
    result.original_source = query_inode_generation(source, &source_fact);
    if (seed) goto done;

    CHECK_OS(renameat2(dir, "source.typ", dir, "source.retained", RENAME_NOREPLACE) == 0 && fsync(dir) == 0,
             "retainOriginalSource");
    replacement = create_file(dir, "source.typ", original_bytes);
    CHECK_OS(replacement >= 0 && same_mount(replacement, result.mount_id) && fsync(dir) == 0 &&
             exact_bytes(replacement, original_bytes) && token_absent(replacement) && exact_token(source, source_token),
             "sameByteSourceReplacementDoesNotInheritToken");
    CHECK_OS(fstat(replacement, &replacement_source_fact) == 0 &&
             fstatat(dir, "source.retained", &tied, AT_SYMLINK_NOFOLLOW) == 0, "replacementSourceReadback");
    CHECK_FACT(same_object(&source_fact, &tied) && !same_object(&source_fact, &replacement_source_fact),
               "replacementSourceIsDistinct");
    CHECK_OS(install_token(replacement, source_token) &&
             exact_token(source, source_token), "copyExactSourceToken");
    result.replacement_source = query_inode_generation(replacement, &replacement_source_fact);

    CHECK_OS(renameat2(root, leaf, root, retained, RENAME_NOREPLACE) == 0 && fsync(root) == 0 && absence(root, leaf),
             "retainOriginalDirectory");
    CHECK_OS(mkdirat(root, leaf, 0700) == 0 && fsync(root) == 0, "createSameNameDirectoryReplacement");
    replacement_dir = openat(root, leaf, O_RDONLY | O_NOFOLLOW | O_DIRECTORY | O_CLOEXEC);
    CHECK_OS(replacement_dir >= 0 && fstat(replacement_dir, &replacement_dir_fact) == 0 &&
             same_mount(replacement_dir, result.mount_id) && token_absent(replacement_dir) &&
             exact_token(dir, directory_token), "directoryReplacementDoesNotInheritToken");
    CHECK_OS(fstatat(root, retained, &tied, AT_SYMLINK_NOFOLLOW) == 0, "retainedDirectoryReadback");
    CHECK_FACT(same_object(&dir_fact, &tied) && !same_object(&dir_fact, &replacement_dir_fact), "replacementRootIsDistinct");
    CHECK_OS(install_token(replacement_dir, directory_token) &&
             exact_token(dir, directory_token), "copyExactDirectoryToken");
    result.replacement_directory = query_inode_generation(replacement_dir, &replacement_dir_fact);

    CHECK_OS(unlinkat(dir, "source.typ", 0) == 0 && unlinkat(dir, "source.retained", 0) == 0 && fsync(dir) == 0 &&
             unlinkat(root, leaf, AT_REMOVEDIR) == 0 && unlinkat(root, retained, AT_REMOVEDIR) == 0 && fsync(root) == 0 &&
             absence(root, leaf) && absence(root, retained), "cleanupExactSyntheticRoots");
done:
    if (replacement_dir >= 0) close(replacement_dir);
    if (replacement >= 0) close(replacement);
    if (source >= 0) close(source);
    if (dir >= 0) close(dir);
    return result;
}

JNIEXPORT jstring JNICALL Java_org_weftext_android_host_NativePrivateStorageReopen_observe(
        JNIEnv *env, jobject self, jint root, jstring fixture, jboolean seed) {
    (void)self;
    const char *leaf = (*env)->GetStringUTFChars(env, fixture, NULL);
    if (!leaf) return NULL;
    struct reopen_result result = reopen_probe(root, leaf, seed == JNI_TRUE);
    (*env)->ReleaseStringUTFChars(env, fixture, leaf);
    char original_dir[128], original_source[128], replacement_dir[128], replacement_source[128];
    generation_json(original_dir, sizeof(original_dir), &result.original_directory);
    generation_json(original_source, sizeof(original_source), &result.original_source);
    generation_json(replacement_dir, sizeof(replacement_dir), &result.replacement_directory);
    generation_json(replacement_source, sizeof(replacement_source), &result.replacement_source);
    char reply[1024];
    int size = snprintf(reply, sizeof(reply), "{\"abi\":\"%s\",\"mechanismsObserved\":%s,\"phase\":\"%s\",\"errno\":%d,"
             "\"mountId\":%" PRIu64 ",\"qualifiedCoreIdentity\":false,\"powerLossVerified\":false,"
             "\"inodeGeneration\":{\"filesystemType\":\"0x%" PRIx64 "\",\"originalDirectory\":%s,"
             "\"originalSource\":%s,\"replacementDirectory\":%s,\"replacementSource\":%s}}",
             PROBE_ABI, result.phase ? "false" : "true", result.phase ? result.phase : "complete", result.error,
             result.mount_id, result.fs_type, original_dir, original_source, replacement_dir, replacement_source);
    if (size < 0 || (size_t)size >= sizeof(reply)) return NULL;
    return (*env)->NewStringUTF(env, reply);
}
