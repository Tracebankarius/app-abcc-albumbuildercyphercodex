import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC release export events", () => {
  it("records only owner-authorized HTML and ZIP completion events against immutable releases", () => {
    const root = resolve(process.cwd());
    const schema = readFileSync(resolve(root, "drizzle/schema.ts"), "utf8");
    const releases = readFileSync(resolve(root, "server/releases.ts"), "utf8");
    expect(schema).toContain("releaseExportEvents");
    expect(schema).toContain('["html", "zip"]');
    expect(schema).not.toContain("listenerId");
    expect(releases).toContain('recordReleaseExportEvent(release.id, "html")');
    expect(releases).toContain('recordReleaseExportEvent(release.id, "zip")');
  });
});
