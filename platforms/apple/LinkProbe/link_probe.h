#ifndef WEFTEXT_APPLE_LINK_PROBE_H
#define WEFTEXT_APPLE_LINK_PROBE_H

#include <stddef.h>
#include <stdint.h>

#define WEFTEXT_APPLE_LINK_PROBE_ORIGINAL_BACKEND_REFUSAL 1

typedef struct WeftextAppleLinkedProfileProbeV1 {
    size_t binding_bytes;
    uint32_t outcome;
} WeftextAppleLinkedProfileProbeV1;

WeftextAppleLinkedProfileProbeV1 weftext_apple_linked_profile_probe_v1(void);

#endif
