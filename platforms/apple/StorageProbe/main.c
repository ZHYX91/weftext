#define _DARWIN_C_SOURCE 1
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <inttypes.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/attr.h>
#include <sys/mount.h>
#include <sys/stat.h>
#include <unistd.h>
#include <uuid/uuid.h>

static const char payload[] = "Weftext APFS fixture\n";
static const char fixture_directory[] = "fixtures";
static const char published[] = "Published.typ";

static void require(bool condition, const char *phase)
{
    if (!condition) {
        fprintf(stderr, "Unexpected observation: %s\n", phase);
        exit(EXIT_FAILURE);
    }
}

static int checked(int result, const char *phase)
{
    if (result < 0) {
        int error = errno;
        fprintf(stderr, "%s: %s (errno %d)\n", phase, strerror(error), error);
        exit(EXIT_FAILURE);
    }
    return result;
}

static struct stat metadata(int fd)
{
    struct stat result;
    checked(fstat(fd, &result), "fstat original descriptor");
    return result;
}

static int private_directory(int parent, const char *name)
{
    int fd = checked(openat(parent, name, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC), "open directory");
    struct stat stat = metadata(fd);
    require(stat.st_uid == geteuid() && (stat.st_mode & 0777) == 0700, "private directory owner and mode");
    return fd;
}

static uint64_t object_identity(int fd)
{
    struct attrlist requested = {
        .bitmapcount = ATTR_BIT_MAP_COUNT,
        .commonattr = ATTR_CMN_RETURNED_ATTRS | ATTR_CMN_FILEID,
    };
    struct {
        uint32_t length;
        attribute_set_t returned;
        uint64_t object;
    } result = {0};
    checked(fgetattrlist(fd, &requested, &result, sizeof(result), FSOPT_REPORT_FULLSIZE), "read native 64-bit object ID");
    require(result.length == sizeof(result) && (result.returned.commonattr & ATTR_CMN_FILEID),
            "native 64-bit object ID returned");
    return result.object;
}

static void report_volume(int fd)
{
    struct statfs filesystem;
    checked(fstatfs(fd, &filesystem), "fstatfs original output");
    require(strcmp(filesystem.f_fstypename, "apfs") == 0, "APFS output volume");

    struct attrlist requested = {
        .bitmapcount = ATTR_BIT_MAP_COUNT,
        .commonattr = ATTR_CMN_RETURNED_ATTRS,
        .volattr = ATTR_VOL_INFO | ATTR_VOL_CAPABILITIES | ATTR_VOL_UUID,
    };
    struct {
        uint32_t length;
        attribute_set_t returned;
        vol_capabilities_attr_t capabilities;
        uuid_t uuid;
    } result = {0};
    checked(fgetattrlist(fd, &requested, &result, sizeof(result), FSOPT_REPORT_FULLSIZE), "read APFS volume attributes");
    uint32_t needed = ATTR_VOL_CAPABILITIES | ATTR_VOL_UUID;
    require(result.length == sizeof(result) && (result.returned.volattr & needed) == needed && !uuid_is_null(result.uuid),
            "volume UUID and capabilities returned");
    char uuid[37];
    uuid_unparse_lower(result.uuid, uuid);
    int format = VOL_CAPABILITIES_FORMAT;
    int interfaces = VOL_CAPABILITIES_INTERFACES;
    printf("{\"volumeUuid\":\"%s\",\"formatCapabilities\":%" PRIu32 ",\"validFormatCapabilities\":%" PRIu32
           ",\"interfaceCapabilities\":%" PRIu32 ",\"validInterfaceCapabilities\":%" PRIu32,
           uuid, result.capabilities.capabilities[format], result.capabilities.valid[format],
           result.capabilities.capabilities[interfaces], result.capabilities.valid[interfaces]);
}

static void report_object(const char *key, uint64_t object)
{
    printf(",\"%s\":\"%016" PRIx64 "\"", key, object);
}

static int create(int directory, const char *name)
{
    int fd = checked(openat(directory, name, O_RDWR | O_CLOEXEC | O_NOFOLLOW | O_CREAT | O_EXCL, 0600), "create fixture exclusively");
    require(write(fd, payload, sizeof(payload) - 1) == (ssize_t)(sizeof(payload) - 1), "write complete fixture");
    return fd;
}

static int open_original(int directory)
{
    int fd = checked(openat(directory, published, O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK), "reopen published fixture");
    struct stat stat = metadata(fd);
    require(S_ISREG(stat.st_mode) && stat.st_nlink == 1 && stat.st_uid == geteuid() &&
            (stat.st_mode & 0777) == 0600, "published fixture type, links, owner and mode");
    char bytes[sizeof(payload)];
    require(pread(fd, bytes, sizeof(bytes), 0) == (ssize_t)(sizeof(payload) - 1) &&
            memcmp(bytes, payload, sizeof(payload) - 1) == 0, "published fixture bytes");
    return fd;
}

static bool exact_leaf(int directory, const char *leaf)
{
    int fd = checked(openat(directory, ".", O_RDONLY | O_DIRECTORY | O_CLOEXEC), "open new enumeration descriptor");
    DIR *stream = fdopendir(fd);
    require(stream != NULL, "open fixture enumeration");
    bool found = false;
    size_t count = 0;
    struct dirent *entry;
    errno = 0;
    while ((entry = readdir(stream)) != NULL) {
        require(++count <= 32, "bounded fixture enumeration");
        if (strcmp(entry->d_name, leaf) == 0)
            found = true;
    }
    require(errno == 0, "complete fixture enumeration");
    checked(closedir(stream), "close enumeration");
    return found;
}

static bool lookup_alias(int directory, const char *leaf)
{
    struct stat stat;
    int status = fstatat(directory, leaf, &stat, AT_SYMLINK_NOFOLLOW);
    require(status == 0 || errno == ENOENT, "alternate spelling lookup");
    return status == 0;
}

static int sync_error(int result)
{
    return result == 0 ? 0 : errno;
}

static void exercise(int root, int directory)
{
    int source = create(directory, "Source.typ");
    int collision = create(directory, "Collision.typ");
    uint64_t source_id = object_identity(source);
    uint64_t collision_id = object_identity(collision);
    require(source_id != collision_id, "distinct file identities");
    require(renameatx_np(directory, "Source.typ", directory, "Collision.typ", RENAME_EXCL) == -1 &&
            errno == EEXIST, "no-overwrite rename rejects collision");
    int original_collision = checked(openat(directory, "Collision.typ", O_RDONLY | O_CLOEXEC | O_NOFOLLOW),
                                     "reopen existing collision");
    require(collision_id == object_identity(original_collision), "collision identity preserved");
    int file_sync = sync_error(fsync(source));
    int full_sync = sync_error(fcntl(source, F_FULLFSYNC));
    checked(renameatx_np(directory, "Source.typ", directory, published, RENAME_EXCL), "publish without overwrite");
    require(!lookup_alias(directory, "Source.typ") && exact_leaf(directory, published), "exact renamed leaf");
    int result = open_original(directory);
    require(source_id == object_identity(result), "published identity stayed with original descriptor");

    checked(symlinkat(published, directory, "Symbolic.typ"), "create owned symlink fixture");
    require(openat(directory, "Symbolic.typ", O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK) == -1 &&
            errno == ELOOP, "nofollow refuses the original symlink");
    int hard_target = create(directory, "HardTarget.typ");
    checked(linkat(directory, "HardTarget.typ", directory, "HardLink.typ", 0), "create owned hardlink fixture");
    require(metadata(hard_target).st_nlink == 2, "hardlink count is observable");

    int binding = create(directory, "Binding.typ");
    uint64_t binding_id = object_identity(binding);
    checked(renameatx_np(directory, "Binding.typ", directory, "BindingOld.typ", RENAME_EXCL), "retire original leaf");
    int replacement = create(directory, "Binding.typ");
    require(binding_id != object_identity(replacement), "same-name replacement has different identity");

    checked(mkdirat(directory, "Parent", 0700), "create original parent");
    int parent = private_directory(directory, "Parent");
    uint64_t parent_id = object_identity(parent);
    checked(renameatx_np(directory, "Parent", directory, "ParentOld", RENAME_EXCL), "retire original parent leaf");
    checked(mkdirat(directory, "Parent", 0700), "create replacement parent");
    int replacement_parent = private_directory(directory, "Parent");
    require(parent_id != object_identity(replacement_parent), "same-name parent has different identity");
    checked(close(replacement_parent), "close replacement parent");
    checked(close(parent), "close retired parent");

    const char nfc[] = "\xc3\xa9.typ";
    const char nfd[] = "e\xcc\x81.typ";
    int unicode = create(directory, nfc);
    require(exact_leaf(directory, nfc) && !exact_leaf(directory, nfd) &&
            !exact_leaf(directory, "PUBLISHED.TYP"), "exact names distinguish alternate spellings");
    bool case_lookup = lookup_alias(directory, "PUBLISHED.TYP");
    bool unicode_lookup = lookup_alias(directory, nfd);
    int directory_sync = sync_error(fsync(directory));
    int root_sync = sync_error(fsync(root));
    printf(",\"caseAliasResolved\":%s,\"unicodeAliasResolved\":%s,"
           "\"syncErrnos\":{\"file\":%d,\"fullFile\":%d,\"directory\":%d,\"root\":%d}",
           case_lookup ? "true" : "false", unicode_lookup ? "true" : "false",
           file_sync, full_sync, directory_sync, root_sync);

    checked(close(unicode), "close Unicode fixture");
    checked(close(replacement), "close replacement fixture");
    checked(close(binding), "close original binding");
    checked(close(hard_target), "close hardlink target");
    checked(close(result), "close published fixture");
    checked(close(original_collision), "close original collision");
    checked(close(collision), "close collision fixture");
    checked(close(source), "close original file");
}

int main(int argc, char **argv)
{
    require(argc == 5, "expected fresh output path, original coordinates and phase");
    bool exercising = strcmp(argv[4], "exercise") == 0;
    require(exercising || strcmp(argv[4], "reopen") == 0, "known probe phase");
    int root = private_directory(AT_FDCWD, argv[1]);
    struct stat stat = metadata(root);
    require((uintmax_t)stat.st_dev == strtoumax(argv[2], NULL, 10) &&
            (uintmax_t)stat.st_ino == strtoumax(argv[3], NULL, 10), "exact output directory identity");
    report_volume(root);

    if (exercising)
        checked(mkdirat(root, fixture_directory, 0700), "create owned fixture directory");
    require(exact_leaf(root, fixture_directory), "exact fixture directory spelling");
    int directory = private_directory(root, fixture_directory);
    require(metadata(directory).st_dev == stat.st_dev, "fixture directory stays in original volume");
    if (exercising)
        exercise(root, directory);
    require(exact_leaf(directory, published), "exact published leaf on reopen");
    int file = open_original(directory);
    report_object("rootObject", object_identity(root));
    report_object("directoryObject", object_identity(directory));
    report_object("publishedObject", object_identity(file));
    puts("}");
    checked(close(file), "close exact published object");
    checked(close(directory), "close fixture directory");
    checked(close(root), "close probe output");
    return EXIT_SUCCESS;
}
