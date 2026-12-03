import { uiDisplayParameter } from "./ui-locale";
import { displayMessage } from "./ui-locale";
import type { AuthorInputSession } from "./author-input";
import { disposeUiTree, message, replaceUiChildren, setUiText, setUiAttr, setUiValidity, uiTextNode, uiTextValue, errorUiText, UiError, type UiText } from "./ui-locale";
/** Visible controls edit the existing native QueryPlan; unknown CEL stays intact. */
import { action, fieldNames, typeNames, ui, valueEditor, emptyNativeValue, type DataSchema, type NativeValue, type Shape, type FormReferences } from "./data-panel";
import { andPredicates, validateQueryGroup, validateQueryPredicate, type QueryBoolean, type QueryPlan, type QueryPredicate, type QueryPredicateGroup } from "./query-plan";
import { filterOperandShape, filterOperators, queryPredicate } from "./query-predicate";
import { updateQueryChoices } from "./query-control-state";
import { extendQueryGroup, groupColumnRenamer, groupWithKey, supportsAggregate, type AggregateOp } from "./query-grouping";
import { queryExpressionFields } from "./query-expression-fields";
import { queryResultStageControls } from "./query-result-stage";
import { queryRelationControls } from "./query-relation-controls";
import { queryDateKind, querySortExpression, queryRelativeDateControls, type QueryDateField } from "./query-relative-date-controls";
export interface PlanField {
    key: string;
    expr: string;
    label: UiText;
    shape?: Shape;
    fieldId?: string;
}
export function queryPlanFields(schema: DataSchema | null, plan: QueryPlan): PlanField[] {
    const fields: PlanField[] = [{ key: "title", expr: "title", label: message("queryColumn.title"), shape: { kind: "scalar", semantic: "text" } }];
    for (const field of schema?.fields ?? [])
        fields.push({ key: field.key, expr: `field(${JSON.stringify(field.id)})`, fieldId: field.id, label: fieldNames[field.key] ?? field.key, shape: field.shape });
    for (const key of ["fileCreated", "fileModified"] as const)
        fields.push({ key, expr: key, label: message(`queryPlan.${key}`), shape: { kind: "scalar", semantic: "instant" } });
    for (const column of plan.select)
        if (!fields.some(field => field.expr === column.expr))
            fields.push({ key: column.name, expr: column.expr, label: fieldNames[column.name] ?? column.name });
    return fields;
}
export function addPlanFilter(plan: QueryPlan, field: PlanField, op: string, value: NativeValue, schema: DataSchema): QueryPlan {
    if (!field.shape) throw new UiError(message("queryValidation.unsupportedOperator"));
    const condition = queryPredicate(field.expr, field.shape, schema, !!field.fieldId, op, value);
    const prior = plan.where;
    return { ...plan, where: typeof prior === "string" && prior.trim()
        ? `(${prior}) && (${condition})` : andPredicates(prior, condition) };
}
const emptySchema = (): DataSchema => ({ definitions: {}, fields: [], types: [], aliases: {} });
function select(label: UiText, options: [
    string,
    UiText
][], value: string): HTMLSelectElement {
    const input = ui("select", "data-input");
    setUiAttr(input, "aria-label", label);
    for (const [key, name] of options) {
        const option = ui("option", "", name);
        option.value = key;
        input.append(option);
    }
    input.value = value;
    return input;
}
function labeled(label: UiText, input: HTMLElement): HTMLLabelElement { const wrapper = ui("label", "data-label", label); wrapper.append(input); return wrapper; }
function groupingControls(plan: QueryPlan, fields: PlanField[], actualSchema: DataSchema, changed: () => void,
    safely: (run: () => void) => void, inputs?: AuthorInputSession): HTMLElement {
    type Group = NonNullable<QueryPlan["group"]>;
    type Column = Group["keys"][number] | Group["aggregates"][number];
    type Focus = { column: Column | undefined; control: "name" | "function" | "up" | "down" };
    const metricChoices: [string, UiText][] = [["count", message("queryAggregate.count")], ["countValues", message("queryAggregate.countValues")], ["countDistinct", message("queryAggregate.countDistinct")], ["avg", message("queryAggregate.avg")], ["sum", message("queryAggregate.sum")], ["min", message("queryAggregate.minimumValue")], ["max", message("queryAggregate.maximumValue")]];
    const group = ui("details");
    const summary = ui("summary", "", message("queryPlan.groupingDisclosure"));
    group.append(summary);
    const rows = ui("div", "query-group-columns"), groupError = ui("p", "data-warning");
    groupError.setAttribute("role", "status");
    const groupChanged = () => {
        changed();
        try {
            if (plan.group) validateQueryGroup(plan.group);
            setUiText(groupError, "");
        } catch (failure) { setUiText(groupError, failure instanceof Error ? errorUiText(failure) : String(failure)); }
    };
    const rowSlots = new Set<string>();
    const previousOperands = new WeakMap<object, string>();
    const renameColumn = groupColumnRenamer(plan);
    const drawGroup = (focus?: Focus) => {
        for (const slot of rowSlots) inputs?.invalidate(slot);
        rowSlots.clear();
        replaceUiChildren(rows);
        const group = plan.group;
        if (!group) {
            if (focus) summary.focus();
            return;
        }
        let restored: HTMLElement | undefined;
        for (const kind of ["keys", "aggregates"] as const) {
            const list = group[kind];
            list.forEach((column, index) => {
                const row = ui("fieldset", "query-group-column");
                const metric = "op" in column;
                row.append(ui("legend", "", metric ? message("queryPlan.metric") : message("queryPlan.groupKey")));
                const name = ui("input", "data-input");
                name.value = column.name;
                name.required = true;
                const slot = `plan-group-${kind}-${index}`;
                rowSlots.add(slot + "-name");
                inputs?.bind(name, slot + "-name");
                name.oninput = () => { renameColumn(column, name.value); groupChanged(); };
                row.append(labeled(message("queryPlan.outputName"), name));
                let metricFunction: HTMLSelectElement | undefined;
                if (metric) {
                    const op = select(message("queryPlan.editFunction"), metricChoices, column.op);
                    metricFunction = op;
                    op.onchange = () => {
                        if (column.expr) previousOperands.set(column, column.expr);
                        column.op = op.value as AggregateOp;
                        if (column.op === "count") delete column.expr;
                        else column.expr ??= previousOperands.get(column) ?? "";
                        groupChanged();
                        drawGroup({ column, control: "function" });
                    };
                    row.append(labeled(message("queryPlan.editFunction"), op));
                }
                if (!metric || column.op !== "count") {
                    const expression = ui("textarea", "data-input");
                    expression.value = column.expr ?? "";
                    expression.required = true;
                    rowSlots.add(slot + "-expression");
                    inputs?.bind(expression, slot + "-expression");
                    expression.oninput = () => { column.expr = expression.value; groupChanged(); };
                    row.append(labeled(message("queryPlan.stageExpression"), expression));
                }
                const adjust = (delta: number) => {
                    let restore: Focus;
                    if (delta) {
                        [list[index], list[index + delta]] = [list[index + delta], list[index]];
                        restore = { column, control: delta < 0 ? "up" : "down" };
                    } else {
                        const columns = [...group.keys, ...group.aggregates], position = columns.indexOf(column);
                        restore = { column: columns[position + 1] ?? columns[position - 1], control: "name" };
                        list.splice(index, 1);
                    }
                    if (!group.keys.length && !group.aggregates.length) delete plan.group;
                    groupChanged();
                    drawGroup(restore);
                };
                const up = action(message("queryShortcut.moveUp"), () => adjust(-1));
                const down = action(message("nodeContents.moveDown"), () => adjust(1));
                up.disabled = index === 0;
                down.disabled = index === list.length - 1;
                if (focus?.column === column) {
                    const control = { name, function: metricFunction, up, down }[focus.control];
                    restored = control && !control.disabled ? control : name;
                }
                row.append(up, down, action(message("queryPlan.removeColumn"), () => adjust(0)));
                rows.append(row);
            });
        }
        if (focus) (restored ?? summary).focus();
    };
    drawGroup();
    const groupField = select(message("queryPlan.groupFieldLabel"), [["", message("queryPlan.noNewKey")], ...fields.map((field): [string, UiText] => [field.expr, field.label])], "");
    const aggregate = select(message("queryPlan.aggregateFunctionLabel"), metricChoices, "count");
    const aggregateField = select(message("queryPlan.aggregateFieldLabel"), [], "");
    const addMetric = action(message("queryPlan.adoptGrouping"), () => safely(() => {
        const key = fields.find(field => field.expr === groupField.value);
        const value = fields.find(field => field.expr === aggregateField.value);
        plan.group = extendQueryGroup(plan.group, key, aggregate.value as AggregateOp, value).group;
        groupChanged();
        drawGroup();
    }));
    const updateMetricFields = () => {
        const op = aggregate.value as AggregateOp;
        const available = fields.filter(field => supportsAggregate(op, field.shape, actualSchema));
        updateQueryChoices(aggregateField, available.map(field => ({ value: field.expr, label: field.label })),
            available.some(field => field.expr === aggregateField.value) ? aggregateField.value : "");
        aggregateField.disabled = op === "count";
        addMetric.disabled = op !== "count" && !available.length;
    };
    aggregate.onchange = updateMetricFields;
    updateMetricFields();
    const addKey = action(message("queryPlan.addKey"), () => {
        const key = fields.find(field => field.expr === groupField.value);
        if (!key) return;
        plan.group = groupWithKey(plan.group, key);
        groupChanged();
        drawGroup();
    });
    addKey.disabled = !groupField.value;
    groupField.onchange = () => { addKey.disabled = !groupField.value; };
    group.append(rows, groupError, groupField, addKey, aggregate, aggregateField, addMetric, action(message("queryPlan.removeGrouping"), () => {
        delete plan.group;
        groupChanged();
        drawGroup();
    }));
    return group;
}
/** This proposal is owned by its caller, and applies only through its existing Draft writer. */
export function queryPlanControls(plan: QueryPlan, schema: DataSchema | null, changed: () => void, references?: FormReferences, inputs?: AuthorInputSession, conditionLabel?: UiText, embedded = false): HTMLElement {
    const host = ui("section", "query-plan-controls"), actualSchema = schema ?? emptySchema(), fields = queryPlanFields(schema, plan);
    const error = ui("p", "data-warning");
    error.setAttribute("role", "status");
    const safely = (run: () => void) => {
        try {
            run();
            setUiText(error, "");
        }
        catch (e) {
            setUiText(error, e instanceof Error ? errorUiText(e) : String(e));
        }
    };
    let requireAdoptedCondition = () => {};
    const adoptPlan = (next: QueryPlan, control: "resultStage" | "relations") => {
        requireAdoptedCondition();
        for (const key of Object.keys(plan) as (keyof QueryPlan)[]) delete plan[key];
        Object.assign(plan, next);
        changed();
        const replacement = queryPlanControls(plan, schema, changed, references, inputs, conditionLabel, embedded);
        const destination = control === "resultStage"
            ? replacement.querySelector<HTMLElement>(":scope > details:first-child > summary")
            : replacement.querySelector<HTMLElement>(".query-relation-controls");
        disposeUiTree(host);
        host.replaceWith(replacement);
        if (destination) {
            if (control === "relations") destination.tabIndex = -1;
            destination.focus();
        }
    };
    if (!embedded) {
        host.append(queryResultStageControls(plan, schema, next => safely(() => adoptPlan(next(), "resultStage"))));
        if (plan.advanced?.from || plan.advanced?.unionAll) {
            host.append(ui("pre", "", JSON.stringify(plan, null, 2)), error);
            return host;
        }
    }
    if (schema?.types.length) {
        const types = ui("fieldset");
        types.append(ui("legend", "", message("queryPlan.noteTypes")));
        for (const type of schema.types) {
            const alias = Object.entries(schema.aliases).find(([, id]) => id === type.id)?.[0] ?? type.id, input = ui("input");
            input.type = "checkbox";
            input.checked = plan.types.some(token => token === alias || token === type.id);
            setUiAttr(input, "aria-label", displayMessage("queryPlan.typeLabel", { p0: uiDisplayParameter(typeNames[alias] ?? alias) }));
            input.onchange = () => {
                plan.types = plan.types.filter(token => token !== alias && token !== type.id);
                if (input.checked)
                    plan.types.push(alias);
                changed();
            };
            types.append(labeled(typeNames[alias] ?? alias, input));
        }
        host.append(types);
    }
    const chips = ui("div", "query-condition-chips"), filterHost = ui("section");
    const expression = ui("textarea", "data-input");
    let syncedExpression = typeof plan.where === "string" ? plan.where : "";
    expression.value = syncedExpression;
    const modes: [QueryBoolean, UiText][] = [
        ["all", message("queryConditions.all")],
        ["any", message("queryConditions.any")],
        ["not", message("queryConditions.not")],
    ];
    const groupTargets: QueryPredicateGroup[] = [];
    const target = select(message("queryConditions.addTo"), [], "");
    const dateFields = fields.flatMap((field): QueryDateField[] => {
        if (!field.shape || (!field.fieldId && !["fileCreated", "fileModified"].includes(field.expr))) return [];
        const kind = queryDateKind(field.shape, actualSchema);
        return kind ? [{ id: field.fieldId ?? field.expr, label: field.label, kind }] : [];
    });
    const slots = new Set<string>();
    let composing = 0;
    requireAdoptedCondition = () => {
        if (composing || expression.value !== syncedExpression)
            throw new UiError(message("queryRelations.adoptFilterFirst"));
    };
    const apply = (next: QueryPredicate | undefined) => {
        if (composing) return;
        if (next !== undefined) validateQueryPredicate(next);
        plan.where = next;
        changed();
        drawConditions();
    };
    const addCondition = (condition: QueryPredicate, appendToRoot = () => andPredicates(plan.where, condition)) => {
        if (composing) return;
        const group = groupTargets[Number(target.value)];
        if (!group) {
            apply(appendToRoot());
            return;
        }
        group.conditions.push(condition);
        try {
            apply(plan.where);
        } catch (error) {
            group.conditions.pop();
            throw error;
        }
    };
    const drawConditions = () => {
        const source = typeof plan.where === "string" ? plan.where : "";
        if (expression.value === syncedExpression) expression.value = source;
        syncedExpression = source;
        for (const slot of slots) inputs?.invalidate(slot);
        slots.clear();
        chips.replaceChildren();
        const priorTarget = groupTargets[Number(target.value)];
        groupTargets.length = 0;
        const row = (node: QueryPredicate, path: number[], replace: (value: QueryPredicate | undefined) => void, edit?: (value: string) => void): HTMLElement => {
            const host = ui("fieldset", "query-condition");
            const number = path.map(index => index + 1).join(".");
            if (typeof node === "string") {
                if (path.length) {
                    const input = ui("textarea", "data-input");
                    setUiAttr(input, "aria-label", displayMessage("queryConditions.edit", { p0: uiDisplayParameter(number) }));
                    input.value = node;
                    const slot = `plan-condition:${number}`;
                    slots.add(slot);
                    inputs?.bind(input, slot);
                    input.addEventListener("compositionstart", () => { composing++; });
                    input.addEventListener("compositionend", () => { composing--; });
                    input.oninput = () => {
                        node = input.value;
                        edit?.(input.value);
                    };
                    host.append(input);
                } else {
                    host.append(ui("code", "", node));
                }
            } else if ("dateKind" in node) {
                host.append(queryRelativeDateControls(dateFields, replace, node));
            } else {
                const group = node;
                const mode = select(message("queryConditions.group"), modes.filter(([op]) => op !== "not" || group.conditions.length === 1), group.op);
                mode.onchange = () => safely(() => replace({ ...group, op: mode.value as QueryBoolean }));
                host.append(mode);
                if (group.op !== "not") groupTargets.push(group);
                group.conditions.forEach((child, index) => {
                    const item = row(child, [...path, index], next => {
                        const conditions = group.conditions.slice();
                        if (next === undefined) conditions.splice(index, 1);
                        else conditions[index] = next;
                        replace(conditions.length ? { ...group, conditions } : undefined);
                    }, value => {
                        group.conditions[index] = value;
                        changed();
                    });
                    const move = (delta: number) => safely(() => {
                        const conditions = group.conditions.slice();
                        [conditions[index], conditions[index + delta]] = [conditions[index + delta], conditions[index]];
                        replace({ ...group, conditions });
                    });
                    const up = action(message("queryShortcut.moveUp"), () => move(-1));
                    const down = action(message("nodeContents.moveDown"), () => move(1));
                    up.disabled = index === 0;
                    down.disabled = index === group.conditions.length - 1;
                    item.append(up, down);
                    host.append(item);
                });
            }
            const wrap = select(message("queryConditions.group"), modes, "all");
            host.append(wrap, action(message("queryConditions.wrap"), () => safely(() =>
                replace({ op: wrap.value as QueryBoolean, conditions: [node] }))),
                action(message("queryPlan.removeCondition"), () => safely(() => replace(undefined))));
            return host;
        };
        if (plan.where) chips.append(row(plan.where, [], apply));
        else
            chips.append(ui("p", "data-help", message("queryPlan.noCondition")));
        target.replaceChildren();
        for (const [index, group] of groupTargets.entries()) {
            const option = ui("option", "", displayMessage("queryConditions.target", { p0: index + 1 }));
            option.value = String(index);
            target.append(option);
            if (priorTarget === group) target.value = option.value;
        }
        target.hidden = !groupTargets.length;
    };
    drawConditions();
    const filterFields = fields.filter((entry): entry is PlanField & { shape: Shape } => !!entry.shape);
    const field = select(message("queryPlan.filterFieldLabel"), filterFields.map((entry, i) => [String(i), entry.label]), "0");
    const operator = select(message("queryPlan.filterOperatorLabel"), [], ""), valueHost = ui("div");
    let value: NativeValue = { kind: "none" };
    const drawValue = () => safely(() => {
        inputs?.invalidate("plan-filter");
        const selected = filterFields[Number(field.value)];
        const shape = filterOperandShape(operator.value, selected.shape, actualSchema);
        valueHost.replaceChildren();
        if (!shape) return;
        value = emptyNativeValue(shape, actualSchema);
        valueHost.append(valueEditor(shape, value, actualSchema, next => { value = next; }, message("queryPlan.filterValueLabel"), { parameterId: selected.expr, path: [] }, 0, references, inputs ? { session: inputs, slot: "plan-filter" } : undefined));
    });
    const drawOperators = () => {
        const selected = filterFields[Number(field.value)], choices = filterOperators(selected.shape, actualSchema, !!selected.fieldId);
        updateQueryChoices(operator, choices, choices.some(option => option.value === operator.value) ? operator.value : "");
        drawValue();
    };
    field.onchange = drawOperators;
    operator.onchange = drawValue;
    drawOperators();
    filterHost.append(ui("h4", "", message("queryPlan.filterTitle")), ui("p", "data-help", message("queryPlan.missingPolicy")), chips, target, field, operator, valueHost, action(message("queryPlan.addCondition"), () => safely(() => {
        const invalid = valueHost.querySelector<HTMLInputElement>(":invalid");
        if (invalid) {
            invalid.reportValidity();
            return;
        }
        const selected = filterFields[Number(field.value)];
        const condition = queryPredicate(selected.expr, selected.shape, actualSchema, !!selected.fieldId, operator.value, value);
        addCondition(condition, () => addPlanFilter(plan, selected, operator.value, value, actualSchema).where);
    })));
    if (dateFields.length)
        filterHost.append(queryRelativeDateControls(dateFields, addCondition));
    const advanced = ui("details");
    advanced.append(ui("summary", "", message("queryPlan.advancedCelDisclosure")));

    inputs?.bind(expression, "plan-cel");
    setUiAttr(expression, "aria-label", conditionLabel ?? message("queryPlan.celProposalLabel"));
    advanced.append(expression, queryExpressionFields(expression, () => ({ fields, plan, schema: actualSchema })), action(message("queryPlan.adoptCondition"), () => safely(() =>
        apply(expression.value.trim() ? expression.value : undefined))));
    filterHost.append(advanced);
    host.append(filterHost);
    const columns = ui("fieldset");
    columns.append(ui("legend", "", message("queryPlan.projectionLegend")));
    for (const entry of fields) {
        const input = ui("input");
        input.type = "checkbox";
        input.checked = plan.select.some(column => column.expr === entry.expr);
        setUiAttr(input, "aria-label", displayMessage("queryPlan.projectionFieldLabel", { p0: uiDisplayParameter(entry.label) }));
        input.onchange = () => {
            plan.select = plan.select.filter(column => column.expr !== entry.expr);
            if (input.checked) {
                if (plan.select.some(column => column.name === entry.key)) {
                    input.checked = false;
                    setUiText(error, message("queryPlan.outputNameConflict"));
                    return;
                }
                plan.select.push({ name: entry.key, expr: entry.expr });
            }
            changed();
        };
        columns.append(labeled(entry.label, input));
    }
    host.append(columns);
    const sorting = ui("section"), orderList = ui("div");
    const drawOrder = () => { orderList.replaceChildren(); plan.order.forEach((order, i) => orderList.append(ui("code", "", displayMessage("queryPlan.sortSummary", { p0: uiDisplayParameter(order.expr), p1: uiDisplayParameter(order.descending ? message("queryPlan.descending") : message("queryPlan.ascending")), p2: uiDisplayParameter(order.nulls === "first" ? message("queryPlan.nullsFirst") : message("queryPlan.nullsLast")) })), action(displayMessage("queryPlan.removeSort", { p0: i + 1 }), () => { plan.order.splice(i, 1); changed(); drawOrder(); }))); };
    drawOrder();
    const sort = select(message("queryPlan.sortFieldLabel"), [], "");
    const direction = select(message("queryPlan.sortDirectionLabel"), [["asc", message("queryPlan.ascending")], ["desc", message("queryPlan.descending")]], "asc");
    const nulls = select(message("queryPlan.nullPlacement"), [["last", message("queryPlan.nullsLast")], ["first", message("queryPlan.nullsFirst")]], "last");
    const sortHint = ui("p", "data-help", message("queryPlan.groupSortHelp"));
    let sortFields: PlanField[] = [];
    const addSort = action(message("queryPlan.addSort"), () => {
        const item = sortFields.find(field => field.expr === sort.value);
        if (!item) return;
        const expr = querySortExpression(item.expr, item.shape, actualSchema, item.fieldId, plan.where);
        plan.order.push({ expr, descending: direction.value === "desc", nulls: nulls.value === "first" ? "first" : "last" });
        changed();
        drawOrder();
    });
    const updateSortFields = () => {
        sortFields = fields;
        if (plan.group) {
            // Core sorts grouped rows in their output namespace, after aggregation and before take.
            sortFields = [...plan.group.keys, ...plan.group.aggregates].map(column => {
                const input = fields.find(field => field.expr === column.expr || field.key === column.expr);
                let shape = input?.shape;
                if ("op" in column && ["count", "countValues", "countDistinct", "avg"].includes(column.op))
                    shape = { kind: "scalar", semantic: column.op === "avg" ? "exact_decimal" : "int" };
                return { key: column.name, expr: column.name, label: column.name, shape, fieldId: input?.fieldId };
            }).filter(field => /^[A-Za-z_][A-Za-z0-9_]*$/.test(field.key));
        }
        sortFields = sortFields.filter(field => !field.shape || supportsAggregate("min", field.shape, actualSchema)
            || queryDateKind(field.shape, actualSchema) === "endpoint");
        updateQueryChoices(sort, sortFields.map(field => ({ value: field.expr, label: field.label })),
            sortFields.some(field => field.expr === sort.value) ? sort.value : "");
        sortHint.hidden = !plan.group;
        addSort.disabled = !sortFields.length;
    };
    updateSortFields();
    sorting.append(ui("h4", "", message("queryPanel.sortLabel")), orderList, sortHint, sort, direction,
        labeled(message("queryPlan.nullPlacement"), nulls), addSort);
    host.append(sorting);
    host.append(groupingControls(plan, fields, actualSchema, () => { changed(); updateSortFields(); drawOrder(); }, safely, inputs));
    const limit = ui("input", "data-input");
    limit.type = "number";
    limit.min = "1";
    limit.max = "10000";
    limit.step = "1";
    limit.value = plan.take == null ? "" : String(plan.take);
    inputs?.bind(limit, "plan-take");
    setUiAttr(limit, "aria-label", message("queryPlan.takeLabel"));
    limit.oninput = () => {
        if (!limit.value)
            delete plan.take;
        else if (limit.validity.valid)
            plan.take = Number(limit.value);
        changed();
    };
    host.append(labeled(message("queryPanel.displayLimitLabel"), limit), error);
    if (schema?.relations?.length || plan.advanced?.related) {
        const relationHost = ui("div");
        const showRelations = () => relationHost.replaceChildren(queryRelationControls(plan,
            schema?.relations?.map(relation => relation.id) ?? [], next => safely(() => {
                adoptPlan(next, "relations");
            })));
        showRelations();
        host.append(relationHost);
    }
    return host;
}
export function queryCallControls(plan: QueryPlan, inputs?: AuthorInputSession): HTMLElement {
    const host = ui("section", "query-call-controls"), call = plan.advanced!.call!;
    host.append(ui("p", "data-help", displayMessage("queryCall.ownerHelp", { p0: uiDisplayParameter(call.owner) })));
    const mode = select(message("queryCall.selectionModeLabel"), [["current", message("queryPanel.currentDefinition")], ["pinned", message("queryDefinition.pinExactRevision")]], call.selection.mode), revision = ui("input", "data-input");
    setUiAttr(revision, "aria-label", message("queryCall.pinnedRevisionLabel"));
    revision.value = call.selection.mode === "pinned" ? call.selection.revision : "";
    inputs?.bind(revision, "call-revision");
    const selection = () => { call.selection = mode.value === "pinned" ? { mode: "pinned", key: call.selection.key, revision: revision.value } : { mode: "current", key: call.selection.key }; revision.disabled = mode.value !== "pinned"; };
    mode.onchange = selection;
    revision.oninput = selection;
    selection();
    host.append(mode, revision);
    const args = ui("div"), draw = () => {
        args.replaceChildren();
        for (const [name, expression] of Object.entries(call.arguments ?? {})) {
            const row = ui("label", "data-label", name), input = ui("input", "data-input");
            input.value = expression;
            inputs?.bind(input, `call-argument:${name}`);
            setUiAttr(input, "aria-label", displayMessage("queryCall.argumentExpressionLabel", { p0: uiDisplayParameter(name) }));
            input.oninput = () => { call.arguments![name] = input.value; };
            row.append(input, action(displayMessage("queryCall.removeArgument", { p0: uiDisplayParameter(name) }), () => { inputs?.invalidate(`call-argument:${name}`); delete call.arguments![name]; draw(); }));
            args.append(row);
        }
    };
    draw();
    const name = ui("input", "data-input");
    setUiAttr(name, "aria-label", message("queryCall.newArgumentNameLabel"));
    inputs?.bind(name, "call-new-argument");
    const error = ui("p", "data-warning");
    host.append(ui("p", "data-help", message("queryCall.argumentHelp")), args, name, action(message("queryCall.addArgument"), () => {
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name.value) || Object.hasOwn(call.arguments ?? {}, name.value)) {
            setUiText(error, message("queryCall.invalidArgumentName"));
            return;
        }
        call.arguments ??= {};
        call.arguments[name.value] = "null";
        name.value = "";
        setUiText(error, "");
        draw();
    }), error);
    return host;
}
