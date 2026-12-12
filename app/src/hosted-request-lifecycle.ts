import { ApiError, decodeApiError } from "./api-error";
import { cancellableQuery } from "./cancellable-query";
import { sameHostedQueryAudience, sameHostedQueryIdentity, type HostedQueryAudience } from "./hosted-state";
import { readStrictJsonResponse } from "./strict-json";
import { message, UiError, type UiText } from "./ui-locale";

export type HostedQueryFailurePolicy = "query" | "independentQuery";
/** A caller selects the ownership of the result. Different uses of the same route may have different owners. */
export type HostedFailurePolicy = "identity" | "scoped" | "media" | HostedQueryFailurePolicy | "currentDocument" | "draftInput" | "preview";
export interface HostedRequestOptions {
    policy: HostedFailurePolicy;
    signal?: AbortSignal;
}
export type HostedJsonRequest = <T>(path: string, data: unknown, options: HostedRequestOptions) => Promise<T>;
export type HostedQueryExecutionPath = "query" | "query/embedded/run";
const queryTicket = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export interface HostedIdentity {
    actor: string;
    deployment: string;
    generation: number;
    version: string;
}
export interface HostedRequestAudience extends HostedQueryAudience {
    requestEpoch: number;
}
interface HostedRequestHost {
    audience: () => HostedRequestAudience;
    isRetired: (target: unknown) => boolean;
    clearDisplay: (reason: UiText, clearToken?: boolean) => void;
    confirmIdentity: (identity: HostedIdentity) => Promise<void>;
    refuseQuery: (reason: UiText) => void;
    fetch: typeof fetch;
    resumeDraftInput?: (target: unknown) => Promise<void> | undefined;
    waitForCompiler?: () => Promise<void>;
}
export class HostedError extends ApiError {
    constructor(error: ApiError, public http: number) {
        super(error.code, error.explanation, error.diagnostics, error.details, error.causes, http);
    }
}

export function createHostedRequestLifecycle(host: HostedRequestHost) {
    const waitForCompiler = host.waitForCompiler ?? (() => new Promise<void>(resolve => setTimeout(resolve, 500)));
    const currentRequest = (captured: HostedRequestAudience) => {
        const current = host.audience();
        return captured.requestEpoch === current.requestEpoch && sameHostedQueryIdentity(captured, current);
    };
    const requestJson: HostedJsonRequest = <T>(path: string, data: unknown, options: HostedRequestOptions) =>
        send(path, data, options, readStrictJsonResponse) as Promise<T>;
    const requestBytes = (path: string, data: unknown, options: HostedRequestOptions) =>
        send(path, data, options, response => response.arrayBuffer());

    async function recheckIdentity(captured: HostedRequestAudience, reason: UiText, signal: AbortSignal | undefined, queryFailure = false) {
        try {
            const current = await requestJson<HostedIdentity>("me", undefined, { policy: "identity", signal });
            const audience = host.audience();
            if (signal?.aborted || !sameHostedQueryIdentity(captured, audience))
                return;
            if (!current || typeof current.actor !== "string" || typeof current.deployment !== "string"
                || !Number.isSafeInteger(current.generation) || typeof current.version !== "string")
                throw new UiError(message("error.invalidResponse"));
            if (current.actor !== captured.actor || current.deployment !== captured.deployment || current.generation !== captured.generation) {
                host.clearDisplay(reason);
                await host.confirmIdentity(current);
            }
            else if (queryFailure && captured.requestEpoch === audience.requestEpoch && sameHostedQueryAudience(captured, audience))
                host.refuseQuery(message("hostedShell.queryObjectOrScopeUnavailable"));
        }
        catch {
            if (queryFailure && !signal?.aborted && currentRequest(captured) && sameHostedQueryAudience(captured, host.audience()))
                host.refuseQuery(message("hostedShell.queryEligibilityUnverified"));
        }
    }

    async function handleFailure(status: number, { policy, signal }: HostedRequestOptions, target: unknown, captured: HostedRequestAudience) {
        const audience = host.audience();
        if (!sameHostedQueryIdentity(captured, audience))
            return;
        if (status === 401) {
            host.clearDisplay(message("hostedShell.credentialsInvalidCacheCleared"), true);
            return;
        }
        if (signal?.aborted)
            return;
        const scopeFailure = status === 404 || status === 409 || status === 410;
        if (scopeFailure && host.isRetired(target)) {
            await recheckIdentity(captured, message("hostedShell.authorizationChangedViewsCacheCleared"), signal);
            return;
        }
        switch (policy) {
            case "query":
            case "independentQuery":
                if (status === 404)
                    await recheckIdentity(captured, message("hostedShell.authorizationChangedRefreshDocuments"), signal, policy === "query");
                return;
            case "media":
                if (status === 404 || status === 410)
                    await recheckIdentity(captured, message("hostedShell.authorizationChangedRefreshMedia"), signal);
                return;
            case "scoped":
                if (scopeFailure)
                    await recheckIdentity(captured, message("hostedShell.authorizationChangedRefreshLinks"), signal);
                return;
            case "currentDocument":
            case "draftInput":
            case "preview":
                if (status === 404 && captured.sessionId !== undefined
                    && captured.requestEpoch === audience.requestEpoch && captured.sessionId === audience.sessionId)
                    host.clearDisplay(message("hostedShell.objectAuthorizationChangedRefreshDocuments"));
                return;
            case "identity":
                return;
        }
    }

    async function send<T>(path: string, data: unknown, options: HostedRequestOptions,
        read: (response: Response) => Promise<T>, queryRunId?: string): Promise<T> {
        const captured = host.audience();
        const resume = options.policy === "draftInput" ? host.resumeDraftInput?.(data) : undefined;
        if (resume)
            await resume;
        if (!currentRequest(captured))
            throw new UiError(message("hostedShell.authorizationChangedRefreshDocuments"));
        const init: RequestInit = {
            method: data === undefined ? "GET" : "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${captured.credential}`, ...(queryRunId ? { "X-Weftext-Query-Run": queryRunId } : {}) },
            body: data === undefined ? undefined : JSON.stringify(data),
            cache: "no-store",
            signal: options.signal,
        };
        for (let retries = 0; ; retries++) {
            const response = await host.fetch(`/api/hosted/${path}`, init);
            if (response.ok)
                return read(response);
            let result: { error?: unknown } | null;
            try {
                result = await readStrictJsonResponse(response) as typeof result;
            }
            catch {
                // An intermediary may return an empty or HTML refusal. Keep
                // the HTTP decision without treating the body as a receipt.
                await handleFailure(response.status, options, data, captured);
                throw new HostedError(new ApiError("invalidResponse", message("error.invalidResponse")), response.status);
            }
            // Only the read-only compiler preview can repeat a request after overload.
            if (options.policy === "preview" && response.status === 429 && retries < 5) {
                await waitForCompiler();
                if (currentRequest(captured) && !options.signal?.aborted)
                    continue;
            }
            await handleFailure(response.status, options, data, captured);
            throw new HostedError(decodeApiError(result?.error) ?? new ApiError("invalidResponse", message("error.invalidResponse")), response.status);
        }
    }

    function runQuery<T>(path: HostedQueryExecutionPath, data: unknown, signal: AbortSignal, policy: HostedQueryFailurePolicy): Promise<T> {
        const captured = host.audience();
        const original = <V>(route: string, payload: unknown, failurePolicy: HostedRequestOptions["policy"], queryRunId?: string): Promise<V> => {
            if (!currentRequest(captured))
                return Promise.reject(new UiError(message("hostedShell.authorizationChangedRefreshDocuments")));
            return send(route, payload, { policy: failurePolicy }, readStrictJsonResponse, queryRunId) as Promise<V>;
        };
        return cancellableQuery(signal, async () => {
            const reserved = await original<{ runId?: unknown } | null>("query/prepare", {}, "identity");
            if (typeof reserved?.runId !== "string" || !queryTicket.test(reserved.runId))
                throw new UiError(message("error.invalidResponse"));
            return { runId: reserved.runId };
        },
            id => original<T>(path, data, policy, id), runId => original("query/cancel", { runId }, "identity"));
    }

    return { requestJson, requestBytes, runQuery };
}
