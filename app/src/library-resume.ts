import type { Inventory, InventoryEntry } from "./types";

export type ResumeList = "visited" | "saved";

/** Remember stable local note locators only. The current inventory supplies every display string. */
export class LibraryResume {
    constructor(private readonly storage: Pick<Storage, "getItem" | "setItem">) {}
    private ids(workspace: string, list: ResumeList): string[] {
        try {
            const raw = this.storage.getItem(this.key(workspace, list));
            if (!raw || raw.length > 4096) return [];
            const ids: unknown = JSON.parse(raw);
            return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string" && id.length <= 100).slice(0, 12) : [];
        } catch { return []; }
    }
    private key(workspace: string, list: ResumeList): string { return `weftext-resume:${workspace}:${list}`; }
    remember(workspace: string, node: string, list: ResumeList): void {
        const existing = this.ids(workspace, list);
        if (existing[0] === node) return;
        try { this.storage.setItem(this.key(workspace, list), JSON.stringify([node, ...existing.filter(id => id !== node)].slice(0, 12))); }
        catch { /* Local preference storage is optional. */ }
    }
    entries(inventory: Inventory, list: ResumeList): InventoryEntry[] {
        if (!inventory.workspaceId) return [];
        const ids = this.ids(inventory.workspaceId, list), eligible = new Map<string, InventoryEntry | null>();
        for (const entry of inventory.entries) {
            if (!entry.nodeId || !ids.includes(entry.nodeId)) continue;
            const admitted = entry.kind === "node" && entry.identityStatus === "admitted";
            eligible.set(entry.nodeId, admitted && !eligible.has(entry.nodeId) ? entry : null);
        }
        return ids.flatMap(id => eligible.get(id) ?? []).slice(0, 5);
    }
}
