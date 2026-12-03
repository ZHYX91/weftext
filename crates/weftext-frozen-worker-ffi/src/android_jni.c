#include "weftext_frozen_worker_v1.h"
#include <android/asset_manager_jni.h>
#include <fcntl.h>
#include <jni.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

typedef uint32_t (*android_worker)(uint32_t, uint32_t, const uint8_t *, size_t,
                                   AAssetManager *, void *, weftext_worker_write);
static android_worker run_worker;

struct response {
    uint8_t *bytes;
    size_t length;
    size_t capacity;
};

static int collect(void *context, const uint8_t *bytes, size_t length) {
    struct response *output = context;
    if (length == 0) {
        return 0;
    }
    if (length > WEFTEXT_WORKER_MAX_OUTPUT - output->length) {
        return 1;
    }
    size_t needed = output->length + length;
    if (needed > output->capacity) {
        size_t capacity = output->capacity == 0 ? 4096 : output->capacity;
        while (capacity < needed) {
            capacity = capacity >= WEFTEXT_WORKER_MAX_OUTPUT / 2
                ? WEFTEXT_WORKER_MAX_OUTPUT
                : capacity * 2;
        }
        uint8_t *resized = realloc(output->bytes, capacity);
        if (resized == NULL) {
            return 1;
        }
        output->bytes = resized;
        output->capacity = capacity;
    }
    memcpy(output->bytes + output->length, bytes, length);
    output->length = needed;
    return 0;
}

static jbyteArray execute(JNIEnv *env, jobject owner, jint role, jobject wire, jobject assets) {
    (void)owner;
    if (run_worker == NULL || wire == NULL || assets == NULL ||
            (role != WEFTEXT_WORKER_RENDER && role != WEFTEXT_WORKER_NOTES)) {
        return NULL;
    }
    jlong capacity = (*env)->GetDirectBufferCapacity(env, wire);
    if (capacity < 1 || capacity > WEFTEXT_WORKER_MAX_INPUT) {
        return NULL;
    }
    const uint8_t *bytes = (*env)->GetDirectBufferAddress(env, wire);
    if (bytes == NULL) {
        return NULL;
    }
    AAssetManager *manager = AAssetManager_fromJava(env, assets);
    if (manager == NULL) {
        return NULL;
    }
    struct response output = {0};
    uint32_t status = run_worker(
        WEFTEXT_WORKER_ABI, (uint32_t)role, bytes, (size_t)capacity, manager, &output, collect);
    jbyteArray result = NULL;
    if (status == WEFTEXT_WORKER_OK && output.length > 0) {
        jsize length = (jsize)output.length;
        result = (*env)->NewByteArray(env, length);
        if (result != NULL) {
            (*env)->SetByteArrayRegion(env, result, 0, length, (const jbyte *)output.bytes);
            if ((*env)->ExceptionCheck(env)) {
                result = NULL;
            }
        }
    }
    free(output.bytes);
    return result;
}

int weftext_worker_android_open_font(AAssetManager *assets, const char *leaf,
                                    size_t expected, int64_t *offset) {
    // Only the fixed compiler manifest calls this helper, never the request.
    if (strspn(leaf, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._-") != strlen(leaf)) {
        return -1;
    }
    char path[256];
    int written = snprintf(path, sizeof(path), "weftext/fonts/%s", leaf);
    if (written <= 0 || (size_t)written >= sizeof(path)) {
        return -1;
    }
    AAsset *asset = AAssetManager_open(assets, path, AASSET_MODE_RANDOM);
    if (asset == NULL) {
        return -1;
    }
    off64_t start = 0, length = 0;
    int fd = AAsset_openFileDescriptor64(asset, &start, &length);
    AAsset_close(asset);
    if (fd < 0) {
        return -1; // A compressed member has no independent FD.
    }
    int flags = fcntl(fd, F_GETFL);
    if (flags < 0 || (flags & O_ACCMODE) != O_RDONLY || start < 0 || length < 0 ||
            (uint64_t)length != expected) {
        close(fd);
        return -1;
    }
    *offset = start;
    return fd;
}

/* Not a dynamic JNI export. Rust's sole JNI_OnLoad resolves this exact method. */
jint weftext_worker_android_register(JavaVM *vm, android_worker run) {
    JNIEnv *env = NULL;
    if (run == NULL || (*vm)->GetEnv(vm, (void **)&env, JNI_VERSION_1_6) != JNI_OK || env == NULL) {
        return JNI_ERR;
    }
    jclass engine = (*env)->FindClass(env, "org/weftext/android/engine/NativeEngine");
    if (engine == NULL) {
        return JNI_ERR;
    }
    const JNINativeMethod methods[] = {{
        "nativeExecute", "(ILjava/nio/ByteBuffer;Landroid/content/res/AssetManager;)[B", (void *)execute
    }};
    jint result = (*env)->RegisterNatives(env, engine, methods, 1);
    (*env)->DeleteLocalRef(env, engine);
    if (result == JNI_OK) {
        run_worker = run;
    }
    return result == JNI_OK ? JNI_VERSION_1_6 : JNI_ERR;
}
