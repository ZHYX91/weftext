#include <jni.h>
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>

#define MAX_REQUEST (96 * 1024 * 1024)
#define MAX_REPLY (256 * 1024 * 1024)

typedef int (*copy_output)(void *, const uint8_t *, size_t);

struct functions {
    int64_t (*issue)(int64_t);
    int (*retire)(int64_t);
    int (*metadata)(int64_t, int, void *, copy_output);
    int (*dispatch)(int64_t, const uint8_t *, size_t, void *, copy_output);
};

struct output {
    JNIEnv *env;
    jbyteArray bytes;
};

static const struct functions *bridge;

static int copy_bytes(void *context, const uint8_t *bytes, size_t len) {
    struct output *output = context;
    JNIEnv *env = output->env;
    if (len > MAX_REPLY || output->bytes != NULL) return -1;
    output->bytes = (*env)->NewByteArray(env, (jsize)len);
    if (output->bytes == NULL) return -1;
    if (len > 0) {
        (*env)->SetByteArrayRegion(env, output->bytes, 0, (jsize)len, (const jbyte *)bytes);
    }
    return (*env)->ExceptionCheck(env) ? -1 : 0;
}

static jbyteArray complete(struct output *output, int status) {
    JNIEnv *env = output->env;
    if ((*env)->ExceptionCheck(env)) return NULL;
    if (status == 0 && output->bytes != NULL) return output->bytes;
    static const char *messages[] = {
        "androidLocalOutputUnavailable", "androidLocalSurfaceUnavailable", "androidLocalIntentRejected",
        "androidLocalRequestBusy", "androidLocalResultUnknown", "androidLocalOutputUnavailable",
    };
    const char *message = status >= 0 && status < (int)(sizeof messages / sizeof messages[0])
        ? messages[status] : messages[0];
    jclass error = (*env)->FindClass(env, "java/lang/IllegalStateException");
    if (error != NULL) (*env)->ThrowNew(env, error, message);
    return NULL;
}

static jlong issue(JNIEnv *env, jclass cls, jlong owner) {
    (void)env;
    (void)cls;
    return bridge->issue(owner);
}

static jint retire(JNIEnv *env, jclass cls, jlong surface) {
    (void)env;
    (void)cls;
    return bridge->retire(surface);
}

static jbyteArray metadata(JNIEnv *env, jclass cls, jlong surface, jboolean contract) {
    (void)cls;
    struct output output = {env, NULL};
    int status = bridge->metadata(surface, contract != JNI_FALSE, &output, copy_bytes);
    return complete(&output, status);
}

static jbyteArray dispatch(JNIEnv *env, jclass cls, jlong surface, jbyteArray original) {
    (void)cls;
    struct output output = {env, NULL};
    if (original == NULL) return complete(&output, 2);
    jsize len = (*env)->GetArrayLength(env, original);
    if (len <= 0 || len > MAX_REQUEST) return complete(&output, 2);
    uint8_t *bytes = malloc((size_t)len);
    if (bytes == NULL) return complete(&output, 5);
    (*env)->GetByteArrayRegion(env, original, 0, len, (jbyte *)bytes);
    int status = (*env)->ExceptionCheck(env) ? 5
        : bridge->dispatch(surface, bytes, (size_t)len, &output, copy_bytes);
    free(bytes);
    return complete(&output, status);
}

int weftext_android_local_host_register(JavaVM *vm, const struct functions *functions) {
    JNIEnv *env = NULL;
    if ((*vm)->GetEnv(vm, (void **)&env, JNI_VERSION_1_6) != JNI_OK) return JNI_ERR;
    jclass adapter = (*env)->FindClass(env, "org/weftext/android/host/AndroidLocalHostJni");
    if (adapter == NULL) return JNI_ERR;
    const JNINativeMethod methods[] = {
        {"issue", "(J)J", (void *)issue},
        {"retire", "(J)I", (void *)retire},
        {"metadata", "(JZ)[B", (void *)metadata},
        {"dispatch", "(J[B)[B", (void *)dispatch},
    };
    bridge = functions;
    return (*env)->RegisterNatives(env, adapter, methods, sizeof methods / sizeof methods[0]) == JNI_OK
        ? JNI_VERSION_1_6 : JNI_ERR;
}
