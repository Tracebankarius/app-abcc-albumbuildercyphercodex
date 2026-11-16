import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = "docs/ABCC_IMPLEMENTATION_HANDOVER.md";
const includedExtensions = new Set([".ts", ".tsx", ".css", ".json", ".sql", ".md"]);
const excludedPaths = new Set([
  output,
  "pnpm-lock.yaml",
  ".project-config.json",
  "dist-portable/public/__manus__/version.json",
]);
const secretPatterns = [
  /\b(?:sk|rk|pk)_live_[A-Za-z0-9_\-]+/g,
  /\bwhsec_[A-Za-z0-9_\-]+/g,
  /mysql:\/\/[^\s"'`]+/g,
];

function isIncluded(file) {
  if (excludedPaths.has(file) || file.startsWith(".manus-logs/") || file.startsWith("node_modules/") || file.startsWith("dist-portable/") || file.startsWith("docs/historical/")) return false;
  return includedExtensions.has(path.extname(file)) || ["package.json", "tsconfig.json", "vitest.config.ts", "vite.config.ts", "vite.config.portable.ts", "drizzle.config.ts", ".gitignore"].includes(file);
}

function redact(content) {
  return secretPatterns.reduce((safeContent, pattern) => safeContent.replace(pattern, "[REDACTED — configure through the host secret manager]"), content);
}

const files = execFileSync("git", ["ls-files"], { cwd: projectRoot, encoding: "utf8" })
  .split("\n")
  .filter(Boolean)
  .filter(isIncluded)
  .sort();

const sections = [];
sections.push("# ABCC Full Implementation Handover\n");
sections.push("> This generated document contains the tracked ABCC source, migrations, tests, configuration, and implementation documentation selected for the next developer. It deliberately excludes local logs, runtime metadata, build output, lockfiles, and live credentials. The repository remains the canonical source; regenerate this file with `pnpm handoff:full-code` after code changes. Read it with `GROK_IMPLEMENTATION_HANDOVER.md`.\n");
sections.push("## Included Files\n");
sections.push(files.map((file) => `- \`${file}\``).join("\n"));

for (const file of files) {
  const content = redact(await readFile(path.join(projectRoot, file), "utf8"));
  const language = path.extname(file).replace(".", "") || "text";
  sections.push(`\n\n---\n\n## \`${file}\`\n\n\`\`\`${language}\n${content.trimEnd()}\n\`\`\``);
}

await writeFile(path.join(projectRoot, output), `${sections.join("\n")}\n`, "utf8");
console.log(`Wrote ${output} with ${files.length} tracked source and documentation files.`);
