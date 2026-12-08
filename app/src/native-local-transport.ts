import { ApiError } from "./api-error";
import { parseStrictJson } from "./strict-json";
import { message } from "./ui-locale";

const schemaVersion = 1;
const maxRequests = 8;
const maxWireBytes = 96 * 1024 * 1024;
const maxReplyBytes = 256 * 1024 * 1024;
const readyTimeoutMs = 5_000;
const deliveryTimeoutMs = 120_000;
const androidReady = "weftext-native-surface";
const androidHost = "appassets.androidplatform.net";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
type Platform = "apple" | "android";
type Binding = { ownerId: string; ownerGeneration: string; surfaceId: string; surfaceEpoch: string };
type Call = { kind: string; method: "get" | "post" };
type Contract = { binding: Binding; calls: Map<string, Call> };
type Payload = { status: number; contentType: string | null; bytes: Uint8Array<ArrayBuffer> };
type Pending = { bytes: number; timer: ReturnType<typeof setTimeout>; resolve: (reply: unknown) => void; reject: (error: ApiError) => void };
type BundlePort = { call(wireBase64: string): Promise<string>; localContract: unknown; viewerRole?: string };
type AndroidPort = { postMessage(wire: string): void; onmessage: ((event: MessageEvent<unknown>) => void) | null };
const bindingFields = ["ownerId", "ownerGeneration", "surfaceId", "surfaceEpoch"] as const;
const unavailable = () => new ApiError("nativeLocalUnavailable", message("error.nativeLocalUnavailable"));
export const nativeLocalOperationUnavailable = () => new ApiError("nativeLocalOperationUnavailable", message("error.nativeLocalOperationUnavailable"));
const unknownResult = () => new ApiError("nativeLocalResultUnknown", message("error.nativeLocalResultUnknown"));
const busy = () => new ApiError("nativeLocalBusy", message("error.nativeLocalBusy"));
const invalidReply = () => new ApiError("invalidResponse", message("error.invalidResponse"));
const preflightRefusals = new WeakMap<ApiError, string>();

function preflightRefusal(path: string, error: ApiError): ApiError {
    preflightRefusals.set(error, path);
    return error;
}

export function isNativePreflightRefusal(error: unknown, path: string): boolean {
    return error instanceof ApiError && preflightRefusals.get(error) === path;
}

export function nativeLocalPlatform(location: Pick<Location, "protocol" | "hostname">): Platform | undefined {
    if (location.protocol === "weftext-bundle:") return "apple";
    if (location.hostname === androidHost) return "android";
}

export function isLinuxControlledViewer(view: Window = window): boolean {
    const port = (view as Window & { weftextNative?: BundlePort }).weftextNative;
    return view.top === view && view.location.href === "weftext-bundle://app/index.html"
        && port?.viewerRole === "linuxControlledReadOnly" && typeof port.call === "function";
}

const fields = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
    !!value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === keys.length
    && keys.every(key => Object.hasOwn(value, key));

function contract(value: unknown): Contract {
    if (!fields(value, ["schemaVersion", "binding", "calls"]) || value.schemaVersion !== schemaVersion
        || !fields(value.binding, bindingFields) || !Array.isArray(value.calls) || !value.calls.length || value.calls.length > 64)
        throw unavailable();
    const wire = value.binding;
    if (!bindingFields.every(key => typeof wire[key] === "string" && uuid.test(wire[key])))
        throw unavailable();
    const binding = Object.fromEntries(bindingFields.map(key => [key, wire[key]])) as Binding;
    const calls = new Map<string, Call>();
    for (const item of value.calls) {
        if (!fields(item, ["path", "kind", "method"]) || typeof item.path !== "string" || !/^\/api\/(?:[a-z-]+\/)*[a-z-]+$/.test(item.path)
            || typeof item.kind !== "string" || !/^[a-z][A-Za-z0-9]*$/.test(item.kind) || item.method !== "get" && item.method !== "post"
            || calls.has(item.path))
            throw unavailable();
        calls.set(item.path, { kind: item.kind, method: item.method });
    }
    return { binding, calls };
}

export function isAppleSettledProfileEntry(view: Window = window): boolean {
    const port = (view as Window & { weftextNative?: BundlePort }).weftextNative;
    if (view.top !== view || view.location.href !== "weftext-bundle://app/index.html" || !port
        || port.viewerRole !== undefined || typeof port.call !== "function") return false;
    try {
        const { calls } = contract(port.localContract);
        const bootstrap = calls.get("/api/bootstrap");
        return calls.size === 1 && bootstrap?.kind === "capabilities" && bootstrap.method === "get";
    } catch {
        return false;
    }
}

const settledFlags = ["ordinaryFiles", "folderNodes", "sourceEditing", "boundedRichEditing", "nativeTypst",
    "serverSync", "officeExport", "localNoteTimeline", "embeddedQueryViews"] as const;

export function isAppleSettledProfileResponse(value: unknown): value is { platform: "macos" | "ios" } {
    return fields(value, ["version", "platform", "initialDocument", "initialDocumentError", "recoveries", "capabilities"])
        && (value.platform === "macos" || value.platform === "ios") && typeof value.version === "string" && value.version.length > 0
        && value.initialDocument === null && value.initialDocumentError === null
        && Array.isArray(value.recoveries) && value.recoveries.length === 0
        && fields(value.capabilities, settledFlags) && Object.values(value.capabilities).every(flag => flag === false);
}

function encodeBase64(bytes: Uint8Array): string {
    const parts: string[] = [], chunk = 0x6000; // Multiple of three. Only the last block can be padded.
    for (let at = 0; at < bytes.length; at += chunk)
        parts.push(btoa(String.fromCharCode(...bytes.subarray(at, at + chunk))));
    return parts.join("");
}

function decodeBase64(wire: unknown, maximum: number): Uint8Array<ArrayBuffer> {
    if (typeof wire !== "string" || wire.length > Math.ceil(maximum / 3) * 4 || wire.length % 4 || /[^A-Za-z0-9+/=]/.test(wire))
        throw invalidReply();
    let binary: string;
    try { binary = atob(wire); } catch { throw invalidReply(); }
    if (binary.length > maximum || btoa(binary.slice(-(binary.length % 3 || 3))) !== wire.slice(-4)) throw invalidReply();
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    return bytes;
}

export function decodeNativeLocalText(bytes: Uint8Array): string {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
}

function parseReply(wire: unknown): unknown {
    if (typeof wire !== "string" || wire.length > maxReplyBytes) throw invalidReply();
    try { return parseStrictJson(wire); } catch { throw invalidReply(); }
}

function decodePayload(wire: unknown, binding: Binding, requestId: string): Payload {
    if (!fields(wire, ["schemaVersion", ...bindingFields, "requestId", "status", "contentType", "bodyBase64"])
        || wire.schemaVersion !== schemaVersion || wire.requestId !== requestId || !bindingFields.every(key => wire[key] === binding[key])
        || typeof wire.status !== "number" || !Number.isInteger(wire.status) || wire.status < 100 || wire.status > 599
        || wire.contentType !== null && (typeof wire.contentType !== "string" || wire.contentType.length > 256 || /[^\x20-\x7e]/.test(wire.contentType))
        || typeof wire.bodyBase64 !== "string")
        throw invalidReply();
    return { status: wire.status, contentType: wire.contentType, bytes: decodeBase64(wire.bodyBase64, maxReplyBytes) };
}

function requestId(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

class NativeLocalTransport {
    private readonly document;
    private readonly ready: Promise<Contract>;
    private readonly pending = new Map<string, Pending>();
    private pendingBytes = 0;
    private retired = false;
    private submit?: (wire: string, id: string, path: string) => void;
    private stopBridge: () => void = () => {};

    constructor(private readonly view: Window, platform: Platform) {
        this.document = view.document;
        this.ready = this.connect(platform);
        // Retain a startup failure until the first actual consumer asks for it.
        void this.ready.catch(() => {});
        view.addEventListener("pagehide", () => this.retire(), { once: true });
    }

    private current(): boolean {
        return !this.retired && this.view.document === this.document;
    }

    private async connect(platform: Platform): Promise<Contract> {
        const address = new URL(this.view.location.href);
        const correctOrigin = platform === "apple" ? address.protocol === "weftext-bundle:" && address.hostname === "app"
            : address.protocol === "https:" && address.hostname === androidHost;
        if (!correctOrigin || address.port || address.username || address.password || address.search || address.hash
            || !["/", "/index.html"].includes(address.pathname) || this.view.top !== this.view)
            throw unavailable();

        if (platform === "apple") {
            const view = this.view as Window & { weftextNative?: BundlePort };
            const port = view.weftextNative;
            if (!port || typeof port.call !== "function") throw unavailable();
            const local = contract(port.localContract), call = port.call.bind(port);
            const gtkAuthorEntry = port.viewerRole === "linuxControlledAuthor" && address.href === "weftext-bundle://app/index.html";
            this.submit = (wire, id, path) => {
                void Promise.resolve(call(encodeBase64(new TextEncoder().encode(wire)))).then(response => {
                    if (this.current() && this.pending.has(id))
                        this.complete(id, parseReply(decodeNativeLocalText(decodeBase64(response, maxReplyBytes))));
                }, error => {
                    if (gtkAuthorEntry && error === "nativeLocalNotSubmitted" && this.current()
                        && view.weftextNative === port && view.top === view && view.location.href === address.href) {
                        this.fail(id, preflightRefusal(path, new ApiError("nativeLocalNotSubmitted", message("originalOperation.endedInputRetained"))));
                    } else this.fail(id, unknownResult());
                })
                    .catch(error => this.fail(id, error instanceof ApiError ? error : unknownResult()));
            };
            return local;
        }

        return new Promise<Contract>((resolve, reject) => {
            const stop = () => this.view.removeEventListener(androidReady, receive);
            const receive = (event: Event) => {
                stop();
                try {
                    const detail: unknown = (event as CustomEvent<unknown>).detail;
                    if (!this.current() || !fields(detail, ["objectName", "generation", "localContract"])
                        || typeof detail.generation !== "string" || !uuid.test(detail.generation)
                        || detail.objectName !== "weftextNative_" + detail.generation.replaceAll("-", ""))
                        throw unavailable();
                    const port = (this.view as unknown as Record<string, AndroidPort | undefined>)[detail.objectName as string];
                    if (!port || typeof port.postMessage !== "function") throw unavailable();
                    const local = contract(detail.localContract);
                    const onmessage = (message: MessageEvent<unknown>) => {
                        if (!this.current() || !this.pending.size) return;
                        let reply: unknown;
                        try { reply = parseReply(message.data); } catch { return; }
                        if (!reply || typeof reply !== "object") return;
                        const envelope = reply as Record<string, unknown>;
                        if (typeof envelope.requestId === "string" && bindingFields.every(key => envelope[key] === local.binding[key]))
                            this.complete(envelope.requestId, reply);
                    };
                    port.onmessage = onmessage;
                    this.stopBridge = () => { if (port.onmessage === onmessage) port.onmessage = null; };
                    this.submit = wire => port.postMessage(wire);
                    resolve(local);
                } catch { reject(unavailable()); }
            };
            this.stopBridge = () => { stop(); reject(unavailable()); };
            this.view.addEventListener(androidReady, receive, { once: true });
        });
    }

    private async waitReady(): Promise<Contract> {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
            return await Promise.race([this.ready, new Promise<never>((_resolve, reject) => {
                timer = setTimeout(() => reject(unavailable()), readyTimeoutMs);
            })]);
        } finally { clearTimeout(timer); }
    }

    private take(id: string): Pending | undefined {
        const request = this.pending.get(id);
        if (request) {
            this.pending.delete(id);
            this.pendingBytes -= request.bytes;
            clearTimeout(request.timer);
        }
        return request;
    }

    private complete(id: string, reply: unknown): void {
        if (this.current()) this.take(id)?.resolve(reply);
    }

    private fail(id: string, error: ApiError): void { this.take(id)?.reject(error); }

    private retire(): void {
        this.retired = true;
        this.stopBridge();
        for (const id of this.pending.keys()) this.fail(id, unknownResult());
    }

    async offers(calls: readonly (Call & { path: string })[]): Promise<boolean> {
        const local = await this.waitReady();
        return this.current() && !!this.submit && calls.every(({ path, method, kind }) => {
            const call = local.calls.get(path);
            return call?.method === method && call.kind === kind;
        });
    }

    async request(path: string, body?: unknown): Promise<Payload> {
        const original = body === undefined ? "" : JSON.stringify(body);
        const local = await this.waitReady();
        if (!this.current() || !this.submit) throw unavailable();
        const call = local.calls.get(path);
        if (!call || (call.method === "get") !== (body === undefined) || typeof original !== "string") throw nativeLocalOperationUnavailable();
        const remaining = maxWireBytes - this.pendingBytes, maxBodyBytes = Math.floor(remaining / 4) * 3;
        if (this.pending.size >= maxRequests || original.length > maxBodyBytes) throw preflightRefusal(path, busy());
        const encoder = new TextEncoder();
        let bytes: Uint8Array;
        if (original.length * 3 <= maxBodyBytes) bytes = encoder.encode(original);
        else {
            const bounded = new Uint8Array(maxBodyBytes), { read, written } = encoder.encodeInto(original, bounded);
            if (read !== original.length) throw preflightRefusal(path, busy());
            bytes = bounded.subarray(0, written);
        }
        const id = requestId();
        if (this.pending.has(id)) throw preflightRefusal(path, busy());
        const wire = JSON.stringify({ schemaVersion, requestId: id, ...local.binding, kind: call.kind, bodyBase64: encodeBase64(bytes) });
        if (wire.length > maxWireBytes - this.pendingBytes) throw preflightRefusal(path, busy());
        const reply = await new Promise<unknown>((resolve, reject) => {
            const timer = setTimeout(() => this.fail(id, unknownResult()), deliveryTimeoutMs);
            this.pending.set(id, { bytes: wire.length, timer, resolve, reject });
            this.pendingBytes += wire.length;
            try { this.submit!(wire, id, path); } catch { this.fail(id, unknownResult()); }
        });
        return decodePayload(reply, local.binding, id);
    }
}

const transports = new WeakMap<Window, NativeLocalTransport>();
export function nativeLocalTransport(): NativeLocalTransport | undefined {
    const platform = nativeLocalPlatform(location);
    if (!platform) return;
    if (typeof window === "undefined") throw unavailable();
    let transport = transports.get(window);
    if (!transport) {
        transport = new NativeLocalTransport(window, platform);
        transports.set(window, transport);
    }
    return transport;
}
