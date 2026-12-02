#pragma once

#include <stddef.h>
#include <stdint.h>

typedef struct WfGtkOwner WfGtkOwner;

typedef struct {
    const uint8_t *data;
    size_t len;
} WfGtkBytes;

typedef void (*WfGtkComplete)(void *context, int ok, WfGtkBytes reply);

WfGtkOwner *wf_gtk_owner_open(const char *profile, const char *enrollment, const char *broker_policy,
                             const char *note, const char *root, int author_mode);
WfGtkBytes wf_gtk_owner_handshake(const WfGtkOwner *owner);
WfGtkBytes wf_gtk_owner_csp(void);
int wf_gtk_owner_asset(const WfGtkOwner *owner, const char *path, WfGtkBytes *bytes, WfGtkBytes *media_type);
/* Returns 1 for accepted, 2 for excluded viewer calls, or 0 for other rejection.
 * Accepted calls complete once on the owner's runtime, with borrowed reply bytes.
 * The adapter retains its original context until completion and drains on the UI thread. */
int wf_gtk_owner_submit(const WfGtkOwner *owner, const uint8_t *wire, size_t length,
                        WfGtkComplete complete, void *context);

/* All fields borrow original bytes until the callback returns. The GTK owner
 * keeps its context for each accepted call and retires only when indicated. */
typedef void (*WfGtkAuthorComplete)(void *context, int ok, WfGtkBytes reply,
                                    WfGtkBytes event, int retired);
int wf_gtk_owner_start_close(const WfGtkOwner *owner, WfGtkAuthorComplete complete, void *context);
int wf_gtk_owner_author_message(const WfGtkOwner *owner, const uint8_t *wire, size_t length,
                                WfGtkAuthorComplete complete, void *context);
int wf_gtk_owner_cancel_close(const WfGtkOwner *owner, WfGtkAuthorComplete complete, void *context);
int wf_gtk_owner_close(WfGtkOwner *owner);
