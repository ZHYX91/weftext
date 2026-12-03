#ifndef WEFTEXT_FROZEN_WORKER_V1_H
#define WEFTEXT_FROZEN_WORKER_V1_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

enum {
    WEFTEXT_WORKER_ABI = 1,
    WEFTEXT_WORKER_RENDER = 1,
    WEFTEXT_WORKER_NOTES = 2,
    WEFTEXT_WORKER_OK = 0,
    WEFTEXT_WORKER_INVALID = 1,
    WEFTEXT_WORKER_FAILED = 2,
    WEFTEXT_WORKER_OUTPUT_FAILED = 3,
    WEFTEXT_WORKER_PANICKED = 4,
    WEFTEXT_WORKER_MAX_INPUT = 96 * 1024 * 1024,
    WEFTEXT_WORKER_MAX_OUTPUT = 24 * 1024 * 1024
};

/* Output is borrowed for this invocation only. Return 0 to accept all bytes.
 * Other returns invalidate all bytes of this reply. The callback must return
 * normally and must not retain the pointer or call this worker recursively. */
typedef int (*weftext_worker_write)(void *, const uint8_t *, size_t);

/* Call only inside the owner's isolated worker after qualifying its role and
 * sealed input. The original input remains readable and immutable through the
 * call. The worker does not retain input, output pointers or caller context.
 * Nonzero status means discard all output and report terminal adapter failure.
 * OK still requires normal worker/result verification by the transport owner. */
uint32_t weftext_frozen_worker_v1(uint32_t abi, uint32_t role, const uint8_t *input,
                                size_t length, void *context, weftext_worker_write write);

#ifdef __cplusplus
}
#endif

#endif
