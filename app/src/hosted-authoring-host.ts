import type { AuthorInputFactory } from "./author-input";
import type { HostedEditor } from "./hosted-editor";
import type { HostedJsonRequest } from "./hosted-request-lifecycle";
import type { HostedDocument } from "./hosted-state";
import type { PanelHost } from "./native-value-form";
import { UiError, message, type UiText } from "./ui-locale";

interface HostedAuthoringPorts {
    document(): Pick<HostedDocument, "resource" | "sessionId" | "baseId" | "source"> | undefined;
    authenticated(): boolean;
    draftReference(): string | undefined;
    editor: Pick<HostedEditor, "value" | "serial" | "authorInputId" | "pausedSession" | "flush" | "applyQueryPatches">;
    editable(): boolean;
    authorInputs: AuthorInputFactory;
    request: HostedJsonRequest;
    retain(): unknown;
    notify(message: UiText): void;
}

/** Adapt writing panels to the exact authorized hosted author input. */
export function createHostedAuthoringHost(host: HostedAuthoringPorts): PanelHost {
    const { editor } = host;
    return {
        authorInputs(basis) {
            const selected = host.document();
            return selected ? host.authorInputs({ kind: "body", resource: selected.resource, reference: host.draftReference() },
                () => host.document() === selected && selected.sessionId === basis.sessionId && !editor.pausedSession,
                undefined, () => editor.serial) : undefined;
        },
        request<T>(path: string, body?: unknown): Promise<T> {
            if (path !== "/api/editor/preview")
                return Promise.reject(new UiError(message("hostedShell.writingControlReadEndpointUnavailable")));
            return host.request<T>("editor/preview", body, { policy: "currentDocument" });
        },
        getDocument() {
            const selected = host.document();
            if (!selected || !host.authenticated() || editor.pausedSession)
                return null;
            return { sessionId: selected.sessionId, source: editor.value, serial: editor.serial, inputId: editor.authorInputId,
                baseId: selected.baseId, path: `resource:${selected.resource}`, root: "", dirty: editor.value !== selected.source };
        },
        async applyPatch(patch, basis) {
            await editor.flush();
            const selected = host.document();
            if (!host.editable() || selected?.sessionId !== basis.sessionId || selected.baseId !== basis.baseId
                || editor.value !== basis.source || editor.serial !== basis.serial || editor.authorInputId !== basis.inputId)
                throw new UiError(message("hostedShell.hostedProposalBasisChanged"));
            host.retain();
            await editor.applyQueryPatches([{ from: patch.from, to: patch.to, insert: patch.text, expected: basis.source.slice(patch.from, patch.to) }], basis, "input.authoring.proposal");
        },
        async openDocument() { throw new UiError(message("hostedShell.cannotOpenHostPath")); },
        notify: message => host.notify(message),
        async prepareAction() {
            await editor.flush();
            if (!host.editable())
                throw new UiError(message("hostedShell.checkDraftSaveBeforeEditing"));
            host.retain();
        },
    };
}
