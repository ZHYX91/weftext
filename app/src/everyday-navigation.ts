import { uiDisplayParameter } from "./ui-locale";
import { message as uiMessage, displayMessage, setUiText, setUiAttr, setUiValidity, uiTextNode, errorUiText, UiError } from "./ui-locale";
import { uiTextValue, type UiText } from "./ui-locale";
/** Personal successful navigation only. A failed open never advances history. */
export class EverydayNavigation {
    private visits: string[] = [];
    private position = -1;
    private recentKeys: string[] = [];
    get current(): string | undefined { return this.visits[this.position]; }
    get recent(): readonly string[] { return this.recentKeys; }
    target(direction: -1 | 1): string | undefined { return this.visits[this.position + direction]; }
    visit(key: string): void {
        if (this.current !== key) {
            this.visits = this.visits.slice(0, this.position + 1);
            this.visits.push(key);
            if (this.visits.length > 128)
                this.visits.shift();
            this.position = this.visits.length - 1;
        }
        this.recentKeys = [key, ...this.recentKeys.filter(item => item !== key)].slice(0, 32);
    }
    arrive(direction: -1 | 1, key: string): void {
        if (this.target(direction) !== key)
            throw new UiError(uiMessage("everydayState.navigationRecordChanged"));
        this.position += direction;
        this.recentKeys = [key, ...this.recentKeys.filter(item => item !== key)].slice(0, 32);
    }
    clear(): void { this.visits = []; this.position = -1; this.recentKeys = []; }
}
export interface EverydayEntry {
    key: string;
    title: string;
    fileName?: string;
    detail: UiText;
    unavailable?: UiText;
    open(): Promise<void>;
}
export interface EverydayCommand {
    id: string;
    label: UiText;
    detail?: UiText;
    unavailable?: UiText;
    run(): void | Promise<void>;
}
export function matchEveryday<T extends {
    title?: string;
    label?: UiText;
    detail?: UiText;
}>(items: readonly T[], text: string): T[] {
    const terms = text.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return items.filter(item => terms.every(term => `${uiTextValue(item.title ?? item.label ?? "")} ${uiTextValue(item.detail ?? "")}`.toLocaleLowerCase().includes(term)));
}

const normalizeQuickOpen = (value: string): string => value.trim().toLocaleLowerCase().normalize("NFC").replace(/\s+/g, " ");

interface QuickOpenText {
    exact: string;
    folded: string;
    withExtension: string;
}

function quickOpenText(exact: string): QuickOpenText {
    // Leave non-Latin combining marks intact. Compare a separate spelling, retaining author text and paths.
    const nonAscii = /[^\x00-\x7f]/.test(exact);
    const unaccented = nonAscii ? exact.normalize("NFKD").replace(/(\p{Script=Latin})\p{Mark}+/gu, "$1") : exact;
    const folded = unaccented.replace(/[\p{P}\s]+/gu, " ").trim();
    // Leave a typed .typ suffix attached so another filename elsewhere in the path cannot satisfy it.
    const withExtension = unaccented.includes(".") ? unaccented.replace(/(?:(?!\.)[\p{P}\s])+/gu, " ").trim() : folded;
    return { exact, folded, withExtension };
}

function containsTerms(terms: readonly string[], ...names: string[]): boolean {
    return terms.every(term => names.some(name => name.includes(term)));
}

function matchWordStarts(text: string, terms: readonly string[]): boolean {
    let matched = 0;
    for (let start = 0; start < text.length;) {
        if (text.startsWith(terms[matched], start)) matched += 1;
        if (matched === terms.length) return true;
        const space = text.indexOf(" ", start);
        if (space < 0) break;
        start = space + 1;
    }
    return false;
}

interface QuickOpenName<T> {
    item: T;
    title: QuickOpenText;
    file: QuickOpenText;
    stem: QuickOpenText;
    detail?: { text: string; normalized: QuickOpenText };
}

/** A search index for one Quick Open dialog. It stores only that dialog's supplied names and detail strings. */
export function prepareQuickOpen<T extends Pick<EverydayEntry, "key" | "title" | "fileName" | "detail">>(
    items: readonly T[], recent: readonly string[],
): (text: string) => T[] {
    const positions = new Map(recent.map((key, index) => [key, index]));
    const recentRank = (item: T) => positions.get(item.key) ?? recent.length;
    const recentFirst = [...items].sort((a, b) => recentRank(a) - recentRank(b));
    let names: QuickOpenName<T>[] | undefined;
    return text => {
        const query = normalizeQuickOpen(text);
        if (!query) return [...recentFirst];
        names ??= items.map(item => {
            const title = quickOpenText(normalizeQuickOpen(item.title));
            const file = quickOpenText(normalizeQuickOpen(item.fileName ?? ""));
            const stem = file.exact.replace(/\.typ$/, "");
            return { item, title, file, stem: stem === title.exact ? title : stem === file.exact ? file : quickOpenText(stem) };
        });
        const terms = query.split(" ");
        const form = query.endsWith(".typ") ? "withExtension" : "folded";
        const foldedQuery = quickOpenText(query)[form];
        const foldedTerms = foldedQuery ? foldedQuery.split(" ") : [];
        const score = (entry: QuickOpenName<T>): number | undefined => {
            const { item, title, file, stem } = entry;
            if (title.exact === query) return 0;
            if (file.exact === query || stem.exact === query) return 1;
            if (title.exact.startsWith(query) || stem.exact.startsWith(query)) return 2;
            const foldedNames = foldedQuery ? [title[form], stem[form], file[form]] : [];
            if (foldedNames.includes(foldedQuery)) return 3;
            if (foldedNames.some(name => name.startsWith(foldedQuery) || matchWordStarts(name, foldedTerms))) return 4;
            if (containsTerms(terms, title.exact, file.exact)) return 5;
            if (foldedQuery && containsTerms(foldedTerms, ...foldedNames)) return 6;
            const detail = uiTextValue(item.detail);
            if (entry.detail?.text !== detail) entry.detail = { text: detail, normalized: quickOpenText(normalizeQuickOpen(detail)) };
            const normalized = entry.detail.normalized;
            if (containsTerms(terms, title.exact, file.exact, normalized.exact)) return 7;
            if (foldedQuery && containsTerms(foldedTerms, ...foldedNames, normalized[form])) return 8;
        };
        const ranked: { item: T; rank: number }[] = [];
        for (const entry of names) {
            const rank = score(entry);
            if (rank !== undefined) ranked.push({ item: entry.item, rank });
        }
        return ranked.sort((a, b) => a.rank - b.rank).map(row => row.item);
    };
}

/** Quick Open only. Keep command and Recent-only picker ordering unchanged. */
export function rankQuickOpen<T extends Pick<EverydayEntry, "key" | "title" | "fileName" | "detail">>(
    items: readonly T[], text: string, recent: readonly string[],
): T[] {
    return prepareQuickOpen(items, recent)(text);
}
