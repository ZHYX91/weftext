import { action, resolveShape, ui, type DataSchema, type Shape } from "./data-panel";
import type { QueryPlan } from "./query-plan";
import type { PlanField } from "./query-plan-controls";
import { message, setUiAttr, uiTextValue } from "./ui-locale";

function shapeName(shape: Shape, schema: DataSchema, depth = 0): string {
    const type = resolveShape(shape, schema);
    if (type.kind === "scalar") return type.semantic;
    if (type.kind === "list" && depth < 3) return `list<${shapeName(type.items, schema, depth + 1)}>`;
    return type.kind;
}

/** Insert the actual scoped symbol into the textarea. Never rewrite the surrounding CEL. */
export function queryExpressionFields(input: HTMLTextAreaElement, context: () => { fields: PlanField[]; plan: QueryPlan; schema: DataSchema } | undefined): HTMLElement {
    const details = ui("details", "query-expression-fields");
    const picker = ui("select", "data-input");
    setUiAttr(picker, "aria-label", message("queryPlan.expressionField"));
    const currentSymbols = () => {
        const current = context();
        if (!current) return [];
        const { fields, schema, plan } = current;
        return [
            ...fields.filter(field => field.shape).map(field => ({ name: field.key, expr: field.expr, label: field.label, shape: field.shape! })),
            ...(plan.parameters ?? []).map(param => ({ name: param.name, expr: param.name, label: param.name, shape: param.shape })),
        ].map(symbol => ({ ...symbol, type: shapeName(symbol.shape, schema) }));
    };
    let completion: { value: string; start: number; end: number } | undefined;
    let composing = false;
    const fill = (prefix: string) => {
        picker.replaceChildren();
        for (const symbol of currentSymbols()) {
            if (!symbol.name.toLowerCase().startsWith(prefix.toLowerCase())) continue;
            const option = ui("option", "", () => `${uiTextValue(symbol.label)} · ${symbol.type} · ${symbol.expr}`);
            option.value = symbol.expr;
            picker.append(option);
        }
    };
    const insert = action(message("queryPlan.insertField"), () => {
        if (composing || input.disabled || input.readOnly || !currentSymbols().some(symbol => symbol.expr === picker.value)
            || completion && input.value !== completion.value) return;
        const start = completion?.start ?? input.selectionStart;
        const end = completion?.end ?? input.selectionEnd;
        input.setRangeText(picker.value, start, end, "end");
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.focus();
        details.open = false;
    });
    details.append(ui("summary", "", message("queryPlan.expressionField")), picker, insert);
    details.addEventListener("toggle", () => {
        if (!details.open) { completion = undefined; picker.replaceChildren(); }
        else if (!completion) fill("");
    });
    input.addEventListener("compositionstart", () => { composing = true; });
    input.addEventListener("compositionend", () => { composing = false; });
    input.addEventListener("keydown", event => {
        if (event.key !== " " || !event.ctrlKey || event.altKey || event.metaKey || composing || event.isComposing) return;
        const caret = input.selectionStart, end = input.selectionEnd;
        const prefix = caret === end ? input.value.slice(0, caret).match(/[\p{L}_][\p{L}\p{N}_]*$/u)?.[0] ?? "" : "";
        fill(prefix);
        if (!picker.options.length) { fill(""); return; }
        event.preventDefault();
        completion = { value: input.value, start: caret - prefix.length, end };
        details.open = true;
        picker.focus();
    });
    picker.addEventListener("keydown", event => {
        if (event.isComposing) return;
        if (event.key === "Enter") { event.preventDefault(); insert.click(); }
        if (event.key === "Escape") { event.preventDefault(); details.open = false; input.focus(); }
    });
    return details;
}
