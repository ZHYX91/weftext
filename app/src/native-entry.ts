export const bundleEntry = "weftext-bundle://app/index.html";

export function isOriginalBundleEntry(view: Window): boolean {
    return view.top === view && view.location.href === bundleEntry;
}

/** Snapshot the current location. Transport selection must also recognize
 * malformed native URLs so they fail at connection instead of falling back to HTTP. */
export function nativeTransportAddress({ protocol, hostname, href }: Location | URL) {
    return { protocol, hostname, href };
}
