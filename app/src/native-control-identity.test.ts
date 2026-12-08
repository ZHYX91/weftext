import test from "node:test";
import assert from "node:assert/strict";
import { nativeControlAddress, nativeControlKey, registerNativeControl, type NativeControlIdentity } from "./native-control-identity";
import { locale } from "./ui-locale";
import { valueEditor, type DataSchema, type NativeValue } from "./native-value-form";
import { TestDocument, TestElement } from "./dom.test-support";

test("control addresses retain exact FieldId/Core path across language changes", () => {
    const identity: NativeControlIdentity = { fieldId: "tasks/reminder", path: [{ kind: "member", key: "作者键\ud800" }, { kind: "index", index: 2 }], variants: [1] };
    locale.set("zh-CN"); const before = nativeControlKey(identity, "minute-helper"); locale.set("en-US");
    assert.equal(nativeControlKey(identity, "minute-helper"), before);
    assert.deepEqual(JSON.parse(before), [identity.fieldId, identity.path, ["minute-helper", [1]]]);
    assert.notEqual(nativeControlKey(identity, "exact-value"), before);
    assert.notEqual(nativeControlKey({ ...identity, variants: [0] }, "minute-helper"), before);
    assert.notEqual(nativeControlKey({ ...identity, path: [] }, "minute-helper"), before);
    locale.set("zh-CN");
});

test("a query parameter cannot alias a field or a second parameter", () => {
    const field = nativeControlKey({ fieldId: "same", path: [] }, "value"), parameter = nativeControlKey({ parameterId: "same", path: [] }, "value");
    assert.notEqual(field, parameter); assert.notEqual(parameter, nativeControlKey({ parameterId: "other", path: [] }, "value"));
    // @ts-expect-error Exactly one actual owner is required.
    const ambiguous: NativeControlIdentity = { fieldId: "field", parameterId: "parameter", path: [] };
    void ambiguous;
});

test("a registered control exposes its captured address independently of its label", () => {
    const path = [{ kind: "member" as const, key: "at" }];
    const control = { dataset: {} } as HTMLElement;
    const address = registerNativeControl(control, { fieldId: "tasks/reminder", path }, "minute-helper");
    path[0].key = "another";
    assert.equal(nativeControlAddress(control), address);
    assert.deepEqual(address.identity.path, [{ kind: "member", key: "at" }]);
    control.dataset.controlKey = "changed";
    assert.throws(() => nativeControlAddress(control), /identity/);
    assert.throws(() => nativeControlAddress({ dataset: {} } as HTMLElement), /identity/);
});

test("open enum suggestions belong to their exact mounted control and leave free text editable", t => {
    class Input extends TestElement { setCustomValidity(): void {} }
    class Textarea extends TestElement {}
    class FormDocument extends TestDocument {
        override createElement(tag: string): TestElement {
            return tag === "input" ? new Input(tag, this) : super.createElement(tag);
        }
    }
    const doc = new FormDocument();
    for (const [key, value] of Object.entries({ document: doc, HTMLInputElement: Input, HTMLTextAreaElement: Textarea })) {
        const original = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { configurable: true, value });
        t.after(() => { if (original) Object.defineProperty(globalThis, key, original); else Reflect.deleteProperty(globalThis, key); });
    }
    const schema: DataSchema = {
        definitions: { Role: { kind: "enum", open: true, values: ["ordinary", " Former ", "", "line\nbreak"] } },
        fields: [], types: [], aliases: {},
    };
    const firstIdentity: NativeControlIdentity = {
        fieldId: "contacts/names", path: [{ kind: "index", index: 0 }, { kind: "member", key: "role" }],
    };
    const edits: NativeValue[] = [];
    const first = valueEditor({ kind: "use", name: "Role" }, { kind: "text", value: "  author value  " }, schema,
        value => { edits.push(value); }, "Role", firstIdentity) as unknown as TestElement;
    const second = valueEditor({ kind: "enum", open: true, values: ["book"] }, { kind: "text", value: "article" }, schema,
        () => assert.fail("unrelated editor changed"), "Role", { fieldId: "library/publication", path: [{ kind: "member", key: "kind" }] }) as unknown as TestElement;
    doc.body.append(first, second);
    const input = first.find("input"), list = first.find("datalist"), otherList = second.find("datalist");
    assert.equal(input.value, "  author value  ");
    assert.equal(input.getAttribute("list"), list.getAttribute("id"));
    assert.notEqual(list.getAttribute("id"), otherList.getAttribute("id"));
    assert.deepEqual(list.children.map(option => option.value), ["ordinary", " Former "]);
    assert.deepEqual(otherList.children.map(option => option.value), ["book"]);
    assert.equal(nativeControlAddress(input as unknown as HTMLElement).key, nativeControlKey(firstIdentity, "value:enum"));

    input.value = " Former "; input.oninput?.();
    input.value = "  noncatalog value  "; input.oninput?.();
    first.remove();
    input.value = "ordinary"; input.oninput?.();
    assert.equal(list.isConnected, false);
    assert.deepEqual(edits, [{ kind: "text", value: " Former " }, { kind: "text", value: "  noncatalog value  " }]);
});
