// Rend un fichier HTML en PDF A4 avec Chrome (Playwright installé dans application/).
// Usage : node render.mjs entree.html sortie.pdf
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, "..", "..", "application", "package.json"));
const { chromium } = require("playwright");

const [, , input, output] = process.argv;
const browser = await chromium.launch(process.env.PW_CHROME_PATH ? { executablePath: process.env.PW_CHROME_PATH } : {});
const page = await browser.newPage();
await page.goto("file://" + path.resolve(here, input), { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: path.resolve(here, output), format: "A4", printBackground: true, preferCSSPageSize: true });
await browser.close();
