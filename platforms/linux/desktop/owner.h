#pragma once

#include <stddef.h>
#include <stdint.h>

typedef struct WfGtkOwner WfGtkOwner;
typedef struct WfGtkRecovery WfGtkRecovery;

typedef struct {
    const uint8_t *data;
    size_t len;
} WfGtkBytes;

typedef void (*WfGtkComplete)(void *context, int ok, WfGtkBytes reply);

WfGtkOwner *wf_gtk_owner_open(const char *profile, const char *enrollment, const char *broker_policy,
                             const char *note, const char *root, int author_mode);
/* Managed startup returns either an editor or an opaque native recovery handle. */
WfGtkOwner *wf_gtk_owner_open_managed(const char *profile, const char *enrollment,
                                    const char *broker_policy, const char *note, const char *root,
                                    const char *workspace_id, const char *node_id,
                                    WfGtkRecovery **recovery);
WfGtkOwner *wf_gtk_owner_open_personal_library(const char *profile, const char *enrollment,
                                             const char *broker_policy, WfGtkRecovery **recovery);
WfGtkBytes wf_gtk_owner_handshake(const WfGtkOwner *owner);
WfGtkBytes wf_gtk_owner_csp(void);
int wf_gtk_owner_asset(const WfGtkOwner *owner, const char *path, WfGtkBytes *bytes, WfGtkBytes *media_type);
/* Returns 1 for accepted, 2 for excluded viewer calls, 3 for a qualified
 * request refused before dispatch, or 0 for other rejection.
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

typedef struct {
    WfGtkBytes before;
    WfGtkBytes after;
} WfGtkRecoverySources;

enum {
    WF_RECOVERY_UNAVAILABLE,
    WF_RECOVERY_BEFORE,
    WF_RECOVERY_AFTER,
    WF_RECOVERY_THIRD_STATE,
    WF_RECOVERY_COMMITTED,
    WF_RECOVERY_RESOLVED,
};

typedef enum {
    WF_RECOVERY_TITLE,
    WF_RECOVERY_OPERATION_LABEL,
    WF_RECOVERY_BEFORE_LABEL,
    WF_RECOVERY_AFTER_LABEL,
    WF_RECOVERY_REFRESH_LABEL,
    WF_RECOVERY_KEEP_LABEL,
    WF_RECOVERY_OPEN_LABEL,
    WF_RECOVERY_CLOSE_LABEL,
    WF_RECOVERY_LOADING_LABEL,
    WF_RECOVERY_UNAVAILABLE_LABEL,
    WF_RECOVERY_BEFORE_STATUS,
    WF_RECOVERY_AFTER_STATUS,
    WF_RECOVERY_THIRD_STATE_LABEL,
    WF_RECOVERY_COMMITTED_LABEL,
    WF_RECOVERY_RESOLVED_LABEL,
    WF_RECOVERY_CHANGED_LABEL,
    WF_RECOVERY_EDITOR_UNAVAILABLE_LABEL,
} WfGtkRecoveryLabel;

/* The toolkit serializes access. Inspection source bytes last until the next
 * recovery action. Only Rust can turn the retained review into a decision. */
WfGtkBytes wf_gtk_recovery_operation_id(const WfGtkRecovery *recovery);
int wf_gtk_recovery_inspect(WfGtkRecovery *recovery, WfGtkRecoverySources *sources);
int wf_gtk_recovery_keep_current(WfGtkRecovery *recovery);
WfGtkOwner *wf_gtk_recovery_open_editor(WfGtkRecovery *recovery);
int wf_gtk_recovery_close(WfGtkRecovery *recovery);
WfGtkBytes wf_gtk_recovery_label(size_t label, int chinese);
