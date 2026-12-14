import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const ignored = new Set([
  "node_modules",
  ".next",
  ".next-e2e",
  "coverage",
  ".git",
  "test-results",
  "playwright-report",
]);
const scannedExtensions = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".json",
  ".html",
]);
const hexColor = new RegExp("#[0-9a-fA-F]{3,8}\\b");
const violations = [];

function isAllowedHex(path, line) {
  const file = relative(process.cwd(), path).replaceAll("\\", "/");
  const hash = String.fromCharCode(35);
  const requiredPwaColor = new RegExp(
    `(?:theme_color|background_color): "(?:${hash}003152|${hash}FFFFFF)"`,
  ).test(line);
  return (
    requiredPwaColor &&
    (file === "app/manifest.ts" || file === "e2e/fe11.spec.ts")
  );
}

async function scan(directory) {
  for (const item of await readdir(directory, { withFileTypes: true })) {
    if (item.isDirectory() && ignored.has(item.name)) continue;
    const path = join(directory, item.name);
    if (item.isDirectory()) {
      await scan(path);
      continue;
    }
    if (!scannedExtensions.has(item.name.slice(item.name.lastIndexOf("."))))
      continue;
    const source = await readFile(path, "utf8");
    source.split(/\r?\n/).forEach((line, index) => {
      if (hexColor.test(line) && !isAllowedHex(path, line))
        violations.push(`${relative(process.cwd(), path)}:${index + 1}`);
      hexColor.lastIndex = 0;
    });
  }
}

await scan(process.cwd());
if (violations.length) {
  console.error(
    `Raw hex colors belong in app/globals.css only:\n${violations.join("\n")}`,
  );
  process.exitCode = 1;
} else {
  console.log("Color tokens check passed.");
}
