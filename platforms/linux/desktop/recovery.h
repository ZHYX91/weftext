#pragma once

#include "owner.h"

/* Runs one native startup window and consumes its original recovery handle.
 * A successful decision can return the original owner as an editor. */
int wf_gtk_run_recovery(WfGtkRecovery *recovery, WfGtkOwner **editor);
