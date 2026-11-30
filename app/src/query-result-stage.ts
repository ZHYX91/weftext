import projectTasks from "../../docs/design/examples/query.project-tasks.json";
import { parseQueryPlan, type QueryPlan } from "./query-plan";
import type { DataSchema } from "./native-value-form";
import { action, ui } from "./data-panel";
import { message, setUiAttr, UiError } from "./ui-locale";

const scope = () => ({ descendants: true, lifecycle: "live" as const });

function outputNames(plan: QueryPlan): string[] {
    if (plan.group) return [...plan.group.keys, ...plan.group.aggregates].map(item => item.name);
    if (plan.select.length) return plan.select.map(item => item.name);
    const child = plan.advanced?.from ?? plan.advanced?.unionAll?.[0];
    if (child) return outputNames(child);
    return plan.advanced?.call ? [] : ["title", "types"];
}

export function queryResultStage(original: QueryPlan, filter: string, name: string, expression: string): QueryPlan {
    name = name.trim();
    expression = expression.trim();
    const outputs = outputNames(original);
    if ((!filter.trim() && !expression) || (!!name !== !!expression)
        || (name && (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || outputs.includes(name)
            || !outputs.length || outputs.some(key => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)))))
        throw new UiError(message("queryPlan.invalidStage"));
    return {
        scope: scope(), types: [], order: [], advanced: { from: structuredClone(original) },
        ...(original.parameters?.length ? { parameters: structuredClone(original.parameters) } : {}),
        ...(filter.trim() ? { where: filter.trim() } : {}),
        select: name ? [...outputs.map(key => ({ name: key, expr: key })), { name, expr: expression }] : [],
    };
}

export function projectTaskSummary(owners: QueryPlan): QueryPlan {
    if (owners.group || owners.advanced || owners.unnest)
        throw new UiError(message("queryPlan.projectOwnerQuery"));
    const result = parseQueryPlan(JSON.stringify(projectTasks));
    const grouped = result.advanced!.from!;
    const branches = grouped.advanced!.unionAll!;
    branches[0] = { ...structuredClone(owners), select: branches[0].select };
    if (owners.parameters?.length) {
        const parameters = structuredClone(owners.parameters);
        result.parameters = parameters;
        grouped.parameters = structuredClone(parameters);
    }
    return result;
}

export function queryResultStageControls(plan: QueryPlan, schema: DataSchema | null, adopt: (next: () => QueryPlan) => void): HTMLElement {
    const group = ui("details");
    group.append(ui("summary", "", message("queryPlan.resultStage")));
    const input = (label: "queryPlan.stageWhere" | "queryPlan.stageName" | "queryPlan.stageExpression") => {
        const field = ui("label", "data-label", message(label)), value = ui("input", "data-input");
        setUiAttr(value, "aria-label", message(label));
        field.append(value); group.append(field); return value;
    };
    const filter = input("queryPlan.stageWhere"), name = input("queryPlan.stageName"), expression = input("queryPlan.stageExpression");
    group.append(action(message("queryPlan.addStage"), () => adopt(() => queryResultStage(plan, filter.value, name.value, expression.value))));
    if (!plan.advanced && !plan.group && !plan.unnest
        && ["tasks/project", "tasks/status"].every(id => schema?.fields.some(f => f.id === id)))
        group.append(ui("p", "data-help", message("queryPlan.projectOwnerHelp")),
            action(message("queryPlan.projectTasks"), () => adopt(() => projectTaskSummary(plan))));
    return group;
}
