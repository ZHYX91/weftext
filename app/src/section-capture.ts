import type { Inventory, InventoryEntry } from "./types";
import { encodeLiteral } from "./session";
import { writingRangeValidator, type WritingMap } from "./writing";

/** The inventory supplies display names. Only a unique admitted identity is a capture destination. */
export function captureNotes(library: Inventory): InventoryEntry[] {
    const seen = new Set<string>(), duplicate = new Set<string>();
    for (const entry of library.entries) {
        if (!entry.nodeId) continue;
        if (seen.has(entry.nodeId)) duplicate.add(entry.nodeId);
        seen.add(entry.nodeId);
    }
    return library.entries.filter(entry => entry.kind === "node" && entry.identityStatus === "admitted"
        && entry.nodeId && !duplicate.has(entry.nodeId));
}

export interface CaptureSection { heading: string | null; at: number; level: number }

/** Bind named sections to qualified root headings. Unqualified boundaries limit the choices. */
export function captureSections(source: string, map: WritingMap): CaptureSection[] {
    const exact = writingRangeValidator(source);
    const end = map.bodyInsertion;
    if (!map.syntaxValid || !end?.writable || end.utf16From !== end.utf16To || !exact(end)) return [];
    const headings = map.structures.filter(item => item.kind === "heading").sort((a, b) => a.range.utf16From - b.range.utf16From);
    const roots = new Map(map.bodyBlocks.filter(block => block.kind === "heading").map(block => [block.range.utf16From, block]));
    const sections: CaptureSection[] = [{ heading: null, at: end.utf16From, level: 0 }];
    const active: { level: number; index: number }[] = [];
    for (const item of headings) {
        if (item.range.utf16From >= end.utf16From) break;
        const root = roots.get(item.range.utf16From);
        if (!root || !item.level || item.range.utf16To !== root.range.utf16To || !exact(root.range) || !exact(root.body)) {
            // A generated/nested or otherwise unqualified heading cannot prove where a section ends.
            for (const pending of active) sections[pending.index].at = -1;
            active.length = 0;
            continue;
        }
        while (active.length && active[active.length - 1].level >= item.level) {
            sections[active.pop()!.index].at = item.range.utf16From;
        }
        active.push({ level: item.level, index: sections.length });
        sections.push({ heading: root.body.raw, at: end.utf16From, level: item.level });
    }
    return sections.filter(section => section.at >= 0);
}

export function captureTextInsertion(source: string, at: number, text: string): string {
    const body = encodeLiteral(text.replace(/\r\n?/g, "\n")).replace(/^(\s*\d+)\.(?=\s)/gm, "$1\\.");
    const prefix = source.slice(Math.max(0, at - 2), at);
    const before = !at || prefix.endsWith("\n\n") ? "" : prefix.endsWith("\n") ? "\n" : "\n\n";
    const after = at === source.length || source[at] === "\n" ? "\n" : "\n\n";
    return before + body + after;
}
