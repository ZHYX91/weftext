import { bindHostedSessionDeparture } from "./hosted-session-lifecycle";
import { hostedDocumentWorkflowFixture } from "./hosted-document-workflow.test-support";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { replaceUiChildren } from "./ui-locale";

// Exercise the remaining shell actions with lightweight DOM/editor ports.
const sourceFile = ts.createSourceFile("hosted.ts", readFileSync(new URL("./hosted.ts", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const names = new Set(["previewCurrentDocument", "confirmDraftBasis", "rereadDraftComparison", "refreshOpenSession", "clearDisplay",
  "retirePersonalCopy", "retireHostedSearchPreview", "controls", "syncPersonalInputRecovery"]);
const statements = sourceFile.statements.filter(node => ts.isFunctionDeclaration(node) && !!node.name && names.has(node.name.text));
assert.equal(statements.length, names.size, "The selected production shell actions must exist");
const compiled = ts.transpileModule(statements.map(node => node.getText(sourceFile)).join("\n"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
export async function hostedSessionFixture() {
  const fixture = await hostedDocumentWorkflowFixture();
  const { context, session, el } = fixture;
  Object.assign(context, { hostedSearchPreview: undefined, replaceUiChildren, focusRevision: 0,
    focusCanvasResult: (result: HTMLElement) => { context.focusedResult = result; },
    navigationOpen: false, closeNavigationDrawer: () => { context.navigationOpen = false; }, resetLayoutComposition() {} });
  vm.createContext(context); vm.runInContext(compiled, context);
  bindHostedSessionDeparture({
    logout: el("logout"), credential: el("token"), page: context.window,
    clearDisplay: (reason, clearToken) => context.clearDisplay(reason, clearToken),
    disposeInterfaceLocale: () => context.interfaceLocale?.dispose(),
    retain: () => context.retain(),
    releaseViewSessions: session.releaseViewSessions,
  });
  return fixture;
}
