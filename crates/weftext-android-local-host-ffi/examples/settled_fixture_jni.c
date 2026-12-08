#include <jni.h>
#include <stddef.h>
#include <stdint.h>

struct callbacks {
    int (*seed)(int);
    int64_t (*open)(int, const uint8_t *, size_t, int);
    int (*revoke)(void);
    int (*stop)(void);
    int (*fill)(int);
    int (*source)(int);
    int (*lock)(int);
    int64_t (*prelocked)(int, const uint8_t *, size_t);
    int (*author)(int, const uint8_t *, size_t);
};

static const struct callbacks *fixture;

static jint seed(JNIEnv *env, jclass cls, jint fd) {
    (void)env;
    (void)cls;
    return fixture->seed(fd);
}

static jlong open(JNIEnv *env, jclass cls, jint fd, jbyteArray path, jint mode) {
    (void)cls;
    if (path == NULL) return -1;
    jsize length = (*env)->GetArrayLength(env, path);
    uint8_t buffer[4096];
    if (length <= 0 || (size_t)length > sizeof buffer) return -1;
    (*env)->GetByteArrayRegion(env, path, 0, length, (jbyte *)buffer);
    return (*env)->ExceptionCheck(env) ? -1
        : fixture->open(fd, buffer, (size_t)length, mode);
}

static jint revoke(JNIEnv *env, jclass cls) {
    (void)env;
    (void)cls;
    return fixture->revoke();
}

static jint stop(JNIEnv *env, jclass cls) {
    (void)env;
    (void)cls;
    return fixture->stop();
}

static jint fill(JNIEnv *env, jclass cls, jint fd) {
    (void)env;
    (void)cls;
    return fixture->fill(fd);
}

static jint source(JNIEnv *env, jclass cls, jint fd) {
    (void)env;
    (void)cls;
    return fixture->source(fd);
}

static jint lock(JNIEnv *env, jclass cls, jint fd) {
    (void)env;
    (void)cls;
    return fixture->lock(fd);
}

static jlong prelocked(JNIEnv *env, jclass cls, jint fd, jbyteArray path) {
    (void)cls;
    if (path == NULL) return -1;
    jsize length = (*env)->GetArrayLength(env, path);
    uint8_t buffer[4096];
    if (length <= 0 || (size_t)length > sizeof buffer) return -1;
    (*env)->GetByteArrayRegion(env, path, 0, length, (jbyte *)buffer);
    return (*env)->ExceptionCheck(env) ? -1 : fixture->prelocked(fd, buffer, (size_t)length);
}

static jint author(JNIEnv *env, jclass cls, jint fd, jbyteArray operation) {
    (void)cls;
    uint8_t buffer[36];
    if (operation == NULL || (*env)->GetArrayLength(env, operation) != (jsize)sizeof buffer) return 89;
    (*env)->GetByteArrayRegion(env, operation, 0, (jsize)sizeof buffer, (jbyte *)buffer);
    return (*env)->ExceptionCheck(env) ? 89 : fixture->author(fd, buffer, sizeof buffer);
}

int weftext_register_settled_fixture(JavaVM *vm, const struct callbacks *callbacks) {
    JNIEnv *env = NULL;
    if ((*vm)->GetEnv(vm, (void **)&env, JNI_VERSION_1_6) != JNI_OK) return JNI_ERR;
    jclass adapter = (*env)->FindClass(env, "org/weftext/android/localhost/AndroidSettledHostFixture");
    if (adapter == NULL) return JNI_ERR;
    const JNINativeMethod methods[] = {
        {"seed", "(I)I", (void *)seed},
        {"open", "(I[BI)J", (void *)open},
        {"revoke", "()I", (void *)revoke},
        {"stop", "()I", (void *)stop},
        {"fill", "(I)I", (void *)fill},
        {"source", "(I)I", (void *)source},
        {"lock", "(I)I", (void *)lock},
        {"prelocked", "(I[B)J", (void *)prelocked},
        {"author", "(I[B)I", (void *)author},
    };
    fixture = callbacks;
    return (*env)->RegisterNatives(env, adapter, methods, sizeof methods / sizeof methods[0]) == JNI_OK
        ? JNI_VERSION_1_6 : JNI_ERR;
}
