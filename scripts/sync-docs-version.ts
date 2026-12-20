import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import packageInfo from "../package.json" with { type: "json" };

// npm version が package.json を更新した後に、各ページの表記を揃える。
const root = resolve(import.meta.dirname, "..");
const version = "v" + packageInfo.version;
const marker = "<!-- mockpus-version -->";

for (const directory of [".", "docs", "docs/en"]) {
  const files = directory === "." ? ["README.md", "README.ja.md"] : readdirSync(join(root, directory));
  for (const file of files) {
    if (!file.endsWith(".md")) continue;
    const path = join(root, directory, file);
    const source = readFileSync(path, "utf8");
    const lines = source.split("\n");
    const english = directory === "docs/en" || (directory === "." && file === "README.md");
    const label = english ? "Documentation for" : "対象バージョン";
    const notice = label + " **Mockpus " + version + "** " + marker;
    const index = lines.findIndex((line) => line.endsWith(marker));
    if (index === -1) lines.splice(1, 0, "", notice);
    else lines[index] = notice;
    const updated = lines.join("\n");
    if (updated !== source) writeFileSync(path, updated);
  }
}
