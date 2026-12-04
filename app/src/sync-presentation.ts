import type { ObjectKey, RemoteSyncProgress, SyncPending, SyncRequest } from "./sync-state";
import { message as uiMessage, type UiText } from "./ui-locale";

export const syncOperationStatus: Record<SyncPending["status"], UiText> = {
    preparing: uiMessage("syncPresentation.preparing"),
    prepared: uiMessage("syncPresentation.prepared"),
    committed: uiMessage("syncPresentation.committed"),
    recoveryPending: uiMessage("syncPresentation.recoveryPending"),
    resolved: uiMessage("syncPresentation.resolved"),
    unknown: uiMessage("syncPresentation.unknown"),
};
export const syncOperationKind: Record<SyncRequest["intent"]["kind"], UiText> = {
    cloneSync: uiMessage("syncPanel.previewClone"),
    applySync: uiMessage("syncPanel.previewApply"),
    mergeSync: uiMessage("syncPresentation.merge"),
    adoptSyncExternal: uiMessage("syncPresentation.adopt"),
    revalidateSync: uiMessage("syncPresentation.revalidate"),
};
export const syncObjectKind: Record<ObjectKey["kind"], UiText> = {
    node: uiMessage("queryColumn.note"),
    directory: uiMessage("nodeContents.directoryKind"),
    rootDirectory: uiMessage("syncRevalidation.kindLibraryBookmark"),
    schema: uiMessage("syncRevalidation.kindPropertyDefinitions"),
    settings: uiMessage("error.api.hostedLibrary.settingsRoleTitle"),
    rules: uiMessage("error.api.hostedLibrary.rulesRoleTitle"),
    tags: uiMessage("field.tags"),
};
export const remoteTransferStatus: Record<RemoteSyncProgress["status"], UiText> = {
    running: uiMessage("syncPresentation.transferring"),
    complete: uiMessage("syncPresentation.transferComplete"),
    failed: uiMessage("syncPresentation.transferFailed"),
    stopped: uiMessage("syncPresentation.transferStopped"),
};
const syncChanges = new Map<string, UiText>([
    ["readDependency", uiMessage("syncPresentation.readDependency")],
    ["receive", uiMessage("syncPresentation.receiveFile")],
    ["receiveCreate", uiMessage("syncPresentation.receiveNewFile")],
    ["relocateFrom", uiMessage("syncPresentation.moveFrom")],
    ["relocateTo", uiMessage("syncPresentation.moveTo")],
    ["relocateVia", uiMessage("syncPresentation.moveVia")],
    ["retireMember", uiMessage("syncPresentation.retireFile")],
    ["retainOriginal", uiMessage("syncPresentation.retainOriginal")],
    ["adoptExternalRemoval", uiMessage("syncPresentation.recordExternalRemoval")],
    ["adoptExternal", uiMessage("syncPresentation.adopt")],
]);
export const syncChangeLabel = (action: string): UiText => syncChanges.get(action) ?? uiMessage("common.unknown");
