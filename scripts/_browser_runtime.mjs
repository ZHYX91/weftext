// Resolve the product's locked public developer dependency.
import { createRequire } from "node:module";

const require = createRequire(new URL("../app/package.json", import.meta.url));
export const { chromium } = require("playwright-core");
