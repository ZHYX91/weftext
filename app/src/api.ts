import { cancellableQuery } from "./cancellable-query";
import { ApiError, decodeApiError } from "./api-error";
import { message } from "./ui-locale";
import { readStrictJsonResponse, StrictJsonError } from "./strict-json";
export { ApiError } from "./api-error";
import { beginNativeRequest } from "./native-api-gate";
import { decodeNativeLocalText, nativeLocalOperationUnavailable, nativeLocalPlatform, nativeLocalTransport } from "./native-local-transport";
import { nativeDraftRequest } from "./native-draft";
export { nativeApiIdle, freezeNativeApi, thawNativeApi } from "./native-api-gate";

if (nativeLocalPlatform(location)) {
  // Android announces the bound document after module evaluation.
  nativeLocalTransport();
} else {
  const fragment = new URLSearchParams(location.hash.slice(1));
  const suppliedToken = fragment.get("token");
  if (suppliedToken) {
    sessionStorage.setItem("weftext-token", suppliedToken);
    history.replaceState(null, "", location.pathname + location.search);
  }
}

async function send(path: string, body?: unknown, runId?: string): Promise<Response> {
  try {
    return await fetch(path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json", "X-Weftext-Token": sessionStorage.getItem("weftext-token") ?? "", ...(runId ? { "X-Weftext-Query-Run": runId } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (error) {
    throw new ApiError("networkRequest", message("error.networkRequest"), [{ origin: "network", text: error instanceof Error ? error.message : String(error) }]);
  }
}

async function json(response: Pick<Response, "text" | "status">): Promise<unknown> {
  try { return await readStrictJsonResponse(response); }
  catch (error) { throw new ApiError("invalidResponse", message("error.invalidResponse"), error instanceof StrictJsonError ? [] : [{ origin: "json", text: error instanceof Error ? error.message : String(error) }], undefined, [], response.status); }
}

function responseError(data: unknown, status: number): ApiError {
  const decoded = data && typeof data === "object" && !Array.isArray(data) && Object.keys(data).length === 1 && Object.hasOwn(data, "error") ? decodeApiError((data as { error: unknown }).error, status) : undefined;
  return decoded ?? new ApiError("invalidResponse", message("error.invalidResponse"), [], undefined, [], status);
}

const succeeded = (status: number): boolean => status >= 200 && status < 300;
function jsonResult<T>(data: unknown, status: number): T {
  if (!succeeded(status) || data && typeof data === "object" && !Array.isArray(data) && Object.keys(data).length === 1 && Object.hasOwn(data, "error"))
    throw responseError(data, status);
  return data as T;
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  if (arguments.length > 2) throw new TypeError("api accepts only path and body; use queryApi for Query cancellation");
  return apiRequest<T>(path, body);
}

/** Query cancellation retires the original server ticket and waits for its ACK.
 * It is separate from aborting an HTTP transport or cancelling an author effect. */
export async function queryApi<T>(path: string, body: unknown, signal: AbortSignal): Promise<T> {
  if (!["/api/query/run", "/api/query/definition/run", "/api/query/embedded/run"].includes(path))
    throw new TypeError("A cancellable query requires a Query execution route");
  if (nativeLocalPlatform(location)) throw nativeLocalOperationUnavailable();
  return cancellableQuery(signal, () => api<{ runId: string }>("/api/query/prepare", {}),
    id => apiRequest<T>(path, body, id), runId => api("/api/query/cancel", { runId }));
}

async function apiRequest<T>(path: string, body?: unknown, runId?: string): Promise<T> {
  const finish = beginNativeRequest();
  try {
    const local = nativeLocalTransport();
    if (local) {
      const reply = await local.request(path, body);
      return jsonResult(await json({ status: reply.status, text: async () => decodeNativeLocalText(reply.bytes) }), reply.status);
    }
    const native = nativeDraftRequest(path, body);
    if (native) {
      const data: unknown = await native;
      if (data && typeof data === "object" && Object.hasOwn(data, "error")) throw responseError(data, 200);
      return data as T;
    }
    const response = await send(path, body, runId);
    return jsonResult(await json(response), response.status);
  } finally { finish(); }
}

export const operationId = (): string => crypto.randomUUID();

export async function apiBlob(path: string, body: unknown): Promise<Blob> {
  const finish = beginNativeRequest();
  try {
    const local = nativeLocalTransport();
    if (local) {
      const reply = await local.request(path, body);
      if (!succeeded(reply.status)) throw responseError(await json({ status: reply.status, text: async () => decodeNativeLocalText(reply.bytes) }), reply.status);
      return new Blob([reply.bytes], { type: reply.contentType ?? "" });
    }
  const response = await send(path, body);
  if (!response.ok) throw responseError(await json(response), response.status);
  return await response.blob();
  } finally { finish(); }
}
