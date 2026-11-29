// Public developer dependency, with an optional explicitly supplied installation.
import { createRequire } from "node:module";

const require = createRequire(new URL("../app/package.json", import.meta.url));
export const { chromium } = require(process.env.WEFTEXT_PLAYWRIGHT_MODULE || "playwright-core");
