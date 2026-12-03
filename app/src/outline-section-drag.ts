import { adjacentSectionTargets, type HeadingEntry, type StructureHeading } from "./heading-structure-state";
import { message, setUiAttr } from "./ui-locale";

type Direction = "up" | "down";
type Move = (item: StructureHeading, direction: Direction, neighbor: StructureHeading) => void;

interface DropTarget {
    neighbor: HeadingEntry;
    direction: Direction;
    headingRow: HTMLElement;
    cueRow: HTMLElement;
}

/** Dragging only chooses a sibling and a direction. The native move checks the exact pair. */
export function attachOutlineSectionDrag(list: HTMLElement, tree: readonly HeadingEntry[], shown: readonly HeadingEntry[], move: Move): void {
    const rows = new Map([...list.querySelectorAll<HTMLElement>("[data-heading-key]")].map(row => [row.dataset.headingKey, row]));
    const neighbors = adjacentSectionTargets(tree);
    const lastRows = new Map<string, HTMLElement>();
    for (const item of [...shown].reverse()) {
        const row = rows.get(item.key);
        if (!row) continue;
        const last = lastRows.get(item.key) ?? row;
        if (!lastRows.has(item.parent)) lastRows.set(item.parent, last);
    }

    let active: { item: HeadingEntry; targets: DropTarget[] } | undefined;
    let cue: HTMLElement | undefined;
    const clearCue = () => {
        if (cue) delete cue.dataset.sectionDrop;
        cue = undefined;
    };
    const finish = () => { clearCue(); active = undefined; };
    const targetFor = (event: DragEvent) => {
        const row = event.target instanceof Element && event.target.closest<HTMLElement>("[data-heading-key]");
        return active?.targets.find(target => target.headingRow === row || target.cueRow === row);
    };
    list.ondragover = event => {
        const target = targetFor(event);
        clearCue();
        if (!target || !event.dataTransfer) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        cue = target.cueRow;
        cue.dataset.sectionDrop = target.direction === "up" ? "before" : "after";
    };
    list.ondragleave = event => {
        if (!(event.relatedTarget instanceof Node) || !list.contains(event.relatedTarget)) clearCue();
    };
    list.ondragend = finish;
    list.ondrop = event => {
        const target = targetFor(event);
        const item = active?.item;
        finish();
        if (!item || !target || !list.isConnected) return;
        event.preventDefault();
        move(item, target.direction, target.neighbor);
    };

    for (const item of shown) {
        const row = rows.get(item.key), candidates = neighbors.get(item.key);
        if (!row || !candidates) continue;
        const targets: DropTarget[] = [];
        for (const direction of ["up", "down"] as const) {
            const neighbor = candidates[direction];
            const headingRow = neighbor && rows.get(neighbor.key);
            if (neighbor && headingRow)
                targets.push({ neighbor, direction, headingRow, cueRow: direction === "down" ? lastRows.get(neighbor.key) ?? headingRow : headingRow });
        }
        if (!targets.length) continue;
        const grip = list.ownerDocument.createElement("span");
        grip.className = "outline-section-grip";
        grip.textContent = "⠿";
        grip.draggable = true;
        grip.setAttribute("aria-hidden", "true");
        setUiAttr(grip, "title", message("writing.moveSection"));
        grip.ondragstart = event => {
            if (!event.dataTransfer || !list.isConnected) { event.preventDefault(); return; }
            active = { item, targets };
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("application/x-weftext-outline-section", "section");
        };
        row.append(grip);
    }
}
