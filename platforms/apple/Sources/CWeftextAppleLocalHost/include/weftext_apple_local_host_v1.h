#ifndef WEFTEXT_APPLE_LOCAL_HOST_V1_H
#define WEFTEXT_APPLE_LOCAL_HOST_V1_H

#include <stddef.h>
#include <stdint.h>

enum {
    WEFTEXT_APPLE_HOST_OK = 0,
    WEFTEXT_APPLE_HOST_INVALID_ARGUMENT = 1,
    WEFTEXT_APPLE_HOST_CLOSING = 2,
    WEFTEXT_APPLE_HOST_OWNER_UNAVAILABLE = 3,
    WEFTEXT_APPLE_HOST_SURFACE_UNAVAILABLE = 4,
    WEFTEXT_APPLE_HOST_ENVELOPE_INVALID = 5,
    WEFTEXT_APPLE_HOST_OPERATION_UNAVAILABLE = 6,
    WEFTEXT_APPLE_HOST_REQUEST_BUSY = 7,
    WEFTEXT_APPLE_HOST_REQUEST_ALREADY_ACTIVE = 8,
    WEFTEXT_APPLE_HOST_RESULT_UNKNOWN = 9,
    WEFTEXT_APPLE_HOST_AUTHOR_FROZEN = 10,
};

typedef struct WeftextAppleHostBytesV1 {
    const uint8_t *data;
    size_t len;
} WeftextAppleHostBytesV1;

/* The result bytes are readable only during the callback. Errors have no
 * bytes. A successful delivery is the original Rust business reply envelope. */
typedef void (*WeftextAppleHostReplyV1)(void *context, int32_t status,
                                     const uint8_t *data, size_t len);
typedef void (*WeftextAppleHostOwnerRefV1)(const void *owner);
typedef int32_t (*WeftextAppleHostIssueV1)(const void *owner, const void **surface,
                                        WeftextAppleHostBytesV1 *contract);
typedef int32_t (*WeftextAppleHostRetireV1)(const void *surface);
typedef void (*WeftextAppleHostReleaseV1)(const void *surface);
typedef int32_t (*WeftextAppleHostDispatchV1)(const void *surface, const uint8_t *data,
                                           size_t len, void *context, WeftextAppleHostReplyV1 reply);

typedef struct WeftextAppleLocalHostVTableV1 {
    /* The owner is a borrowed Rust Arc. Retain it synchronously during the
     * borrow before using it later. Return each retain exactly once. */
    WeftextAppleHostOwnerRefV1 retain_owner;
    WeftextAppleHostOwnerRefV1 release_owner;
    /* OK transfers one surface handle. Its immutable contract bytes are
     * readable until the caller returns that handle to release_surface. */
    WeftextAppleHostIssueV1 issue_surface;
    /* Retirement stops new work and delivery. Accepted work stays owned. */
    WeftextAppleHostRetireV1 retire_surface;
    /* Release one successful issue, after all synchronous calls on it end.
     * The caller does not need to wait for asynchronous callbacks. */
    WeftextAppleHostReleaseV1 release_surface;
    /* Input is borrowed for this call only. A nonzero result invokes no
     * callback. OK transfers exactly one callback, which may arrive on any
     * thread, before dispatch returns, and after retirement or handle release.
     * The receiver must support all of these cases without reentering dispatch. */
    WeftextAppleHostDispatchV1 dispatch;
} WeftextAppleLocalHostVTableV1;

/* Created only from an already admitted NativeLocalHost in Rust. Owner
 * admission and drain, runtime and document trust remain with composition. */
typedef struct WeftextAppleLocalHostBindingV1 {
    uint32_t abi_version;
    const void *owner;
    const WeftextAppleLocalHostVTableV1 *functions;
} WeftextAppleLocalHostBindingV1;

#endif
