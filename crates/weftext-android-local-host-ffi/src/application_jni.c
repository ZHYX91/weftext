#include <jni.h>
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>

#define MAX_SOURCE_BYTES (2 * 1024 * 1024)
#define REQUEST_BYTES 36

struct functions {
    int64_t (*open)(int, const uint8_t *, size_t, int, const uint8_t *, const uint8_t *, size_t);
    int (*original_id)(int64_t, uint8_t *);
    int (*close)(int64_t);
};

static const struct functions *application;

static jlong open_original(JNIEnv *env, jclass cls, jint fd, jbyteArray path, jboolean initialize,
                          jbyteArray request, jbyteArray original) {
    (void)cls;
    if (path == NULL || ((request == NULL) != (original == NULL))) return -1;
    uint8_t coordinates[4096], id[REQUEST_BYTES];
    jsize path_size = (*env)->GetArrayLength(env, path);
    if (path_size < 1 || (size_t)path_size > sizeof coordinates) return -1;
    (*env)->GetByteArrayRegion(env, path, 0, path_size, (jbyte *)coordinates);
    if ((*env)->ExceptionCheck(env)) return -1;
    if (original == NULL)
        return application->open(fd, coordinates, path_size, initialize != JNI_FALSE, NULL, NULL, 0);
    jsize length = (*env)->GetArrayLength(env, original);
    if ((*env)->GetArrayLength(env, request) != REQUEST_BYTES || length < 0 || length > MAX_SOURCE_BYTES)
        return -1;
    (*env)->GetByteArrayRegion(env, request, 0, REQUEST_BYTES, (jbyte *)id);
    if ((*env)->ExceptionCheck(env)) return -1;
    uint8_t *bytes = malloc(length > 0 ? (size_t)length : 1);
    if (bytes == NULL) return -1;
    if (length > 0) (*env)->GetByteArrayRegion(env, original, 0, length, (jbyte *)bytes);
    jlong result = (*env)->ExceptionCheck(env) ? -1
        : application->open(fd, coordinates, path_size, initialize != JNI_FALSE, id, bytes, length);
    free(bytes);
    return result;
}

static jbyteArray original_id(JNIEnv *env, jclass cls, jlong handle) {
    (void)cls;
    uint8_t id[REQUEST_BYTES];
    if (application->original_id(handle, id) != 0) return NULL;
    jbyteArray result = (*env)->NewByteArray(env, REQUEST_BYTES);
    if (result != NULL) (*env)->SetByteArrayRegion(env, result, 0, REQUEST_BYTES, (jbyte *)id);
    return result;
}

static jint close_original(JNIEnv *env, jclass cls, jlong handle) {
    (void)env;
    (void)cls;
    return application->close(handle);
}

int weftext_register_android_application(JavaVM *vm, const struct functions *functions) {
    JNIEnv *env = NULL;
    if ((*vm)->GetEnv(vm, (void **)&env, JNI_VERSION_1_6) != JNI_OK) return JNI_ERR;
    jclass adapter = (*env)->FindClass(env, "org/weftext/android/AndroidOriginalOwner");
    if (adapter == NULL) return JNI_ERR;
    const JNINativeMethod methods[] = {
        {"openOriginal", "(I[BZ[B[B)J", (void *)open_original},
        {"originalId", "(J)[B", (void *)original_id},
        {"closeOriginal", "(J)I", (void *)close_original},
    };
    application = functions;
    return (*env)->RegisterNatives(env, adapter, methods, sizeof methods / sizeof methods[0]) == JNI_OK
        ? JNI_VERSION_1_6 : JNI_ERR;
}
