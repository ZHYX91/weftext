#include "weftext_frozen_worker_v1.h"
#include <jni.h>
#include <stdlib.h>
#include <string.h>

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

static jbyteArray execute(JNIEnv *env, jobject owner, jint role, jobject wire) {
    (void)owner;
    if (wire == NULL || (role != WEFTEXT_WORKER_RENDER && role != WEFTEXT_WORKER_NOTES)) {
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
    struct response output = {0};
    uint32_t status = weftext_frozen_worker_v1(
        WEFTEXT_WORKER_ABI, (uint32_t)role, bytes, (size_t)capacity, &output, collect);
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

/* Not a dynamic JNI export. Rust's sole JNI_OnLoad resolves this exact method. */
jint weftext_worker_android_register(JavaVM *vm) {
    JNIEnv *env = NULL;
    if ((*vm)->GetEnv(vm, (void **)&env, JNI_VERSION_1_6) != JNI_OK || env == NULL) {
        return JNI_ERR;
    }
    jclass engine = (*env)->FindClass(env, "org/weftext/android/engine/NativeEngine");
    if (engine == NULL) {
        return JNI_ERR;
    }
    const JNINativeMethod methods[] = {{"nativeExecute", "(ILjava/nio/ByteBuffer;)[B", (void *)execute}};
    jint result = (*env)->RegisterNatives(env, engine, methods, 1);
    (*env)->DeleteLocalRef(env, engine);
    return result == JNI_OK ? JNI_VERSION_1_6 : JNI_ERR;
}
