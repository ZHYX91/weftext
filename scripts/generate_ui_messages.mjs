import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = path.join(root, "assets/ui-messages.json");
const target = path.join(root, "app/src/ui-messages.ts");
const chineseTarget = path.join(root, "app/src/ui-messages.zh-CN.ts");
const englishTarget = path.join(root, "app/src/ui-messages.en-US.ts");
const catalog = JSON.parse(fs.readFileSync(source, "utf8"));
const expectedKeys = (value, keys, description) => {
  if (!value || Array.isArray(value) || typeof value !== "object" || Object.keys(value).sort().join("\0") !== [...keys].sort().join("\0")) throw new Error(`Invalid ${description}`);
};
expectedKeys(catalog, ["version", "defaultLocale", "locales", "messages"], "UI catalog header");
if (catalog.version !== 1 || catalog.defaultLocale !== "zh-CN" || JSON.stringify(catalog.locales) !== '["zh-CN","en-US"]') throw new Error("Unsupported UI catalog version/locales");
const zh = [], en = [], definitions = Object.create(null), params = [];
for (const [key, entry] of Object.entries(catalog.messages)) {
  if (!/^[A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*)+$/.test(key)) throw new Error(`Invalid UI key ${key}`);
  expectedKeys(entry, ["zh-CN", "en-US", "params"], `UI message ${key}`);
  if (typeof entry["zh-CN"] !== "string" || !entry["zh-CN"] || typeof entry["en-US"] !== "string" || !entry["en-US"]) throw new Error(`Missing UI translation ${key}`);
  if (!entry.params || typeof entry.params !== "object" || Array.isArray(entry.params)) throw new Error(`Invalid UI parameters ${key}`);
  const names = Object.keys(entry.params).sort();
  for (const [name, type] of Object.entries(entry.params)) if (!/^[A-Za-z][A-Za-z0-9]*$/.test(name) || !["text", "integer"].includes(type)) throw new Error(`Invalid UI parameter ${key}.${name}`);
  for (const language of catalog.locales) {
    const actual = [...new Set([...entry[language].matchAll(/\{([A-Za-z][A-Za-z0-9]*)\}/g)].map(match => match[1]))].sort();
    if (JSON.stringify(actual) !== JSON.stringify(names)) throw new Error(`UI parameter mismatch ${key}/${language}`);
  }
  const catalogIndex = zh.length;
  zh.push(entry["zh-CN"]);
  en.push(entry["en-US"]);
  const separator = key.lastIndexOf(".");
  const namespace = key.slice(0, separator), leaf = key.slice(separator + 1);
  (definitions[namespace] ??= Object.create(null))[leaf] = names.length ? [catalogIndex, entry.params] : catalogIndex;
  params.push(`  ${JSON.stringify(key)}: { ${Object.entries(entry.params).map(([name, type]) => `${name}: ${type === "text" ? "string" : "number"}`).join("; ")} };`);
}
const header = "// Generated from assets/ui-messages.json. Run node scripts/generate_ui_messages.mjs.\n";
const generated = `${header}export type MessageKey = keyof MessageParamsMap;\nexport interface MessageParamsMap {\n${params.join("\n")}\n}\nexport type MessageParameterTypes = Readonly<Record<string, "text" | "integer">>;\nexport type MessageDefinition = number | readonly [catalogIndex: number, parameters: MessageParameterTypes];\nexport const messageDefinitions: Readonly<Record<string, Readonly<Record<string, MessageDefinition>>>> = ${JSON.stringify(definitions, null, 2)};\n`;
const catalogModule = (name, values) => `${header}// These templates follow the indexes in messageDefinitions.\nexport const ${name}: readonly string[] = ${JSON.stringify(values, null, 2)};\n`;
const chinese = catalogModule("zhCN", zh);
const english = catalogModule("enUS", en);
for (const [file, content] of [[target, generated], [chineseTarget, chinese], [englishTarget, english]]) {
  if (process.argv.includes("--check")) {
    if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== content) throw new Error(`Generated UI messages are stale: ${path.basename(file)}; run node scripts/generate_ui_messages.mjs`);
  } else fs.writeFileSync(file, content);
}
