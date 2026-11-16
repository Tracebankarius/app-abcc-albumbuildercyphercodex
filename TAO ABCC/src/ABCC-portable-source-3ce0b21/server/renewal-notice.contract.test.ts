import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC renewal tolerance experience", () => {
  it("keeps the quiet three-month reminder small and the following three-month attention reminder persistent without blocking work", () => {
    const root = resolve(process.cwd());
    const notice = readFileSync(resolve(root, "client/src/components/RenewalNotice.tsx"), "utf8");
    const library = readFileSync(resolve(root, "client/src/pages/Home.tsx"), "utf8");
    expect(notice).toContain('access.status === "grace_quiet"');
    expect(notice).toContain('access.status !== "grace_attention"');
    expect(notice).toContain("fixed inset-x-3 bottom-3");
    expect(notice).toContain("lg:w-1/2");
    expect(notice).toContain("next annual period remains anchored to that original anniversary");
    expect(notice).toContain("you can continue working with your albums normally");
    expect(library).toContain("<RenewalNotice access={access.data} />");
  });
});
