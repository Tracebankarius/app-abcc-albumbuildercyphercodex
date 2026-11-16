import { describe, expect, it } from "vitest";
import { getWebShareTargets } from "../client/src/lib/shareTargets";

describe("ABCC web share targets", () => {
  it("provides the supported major web targets without pretending every app has a direct web composer", () => {
    const targets = getWebShareTargets({ url: "https://abcc.example/r/edition", title: "Edition", text: "Listen", imageUrl: "https://abcc.example/cover.png" });
    expect(targets.map((target) => target.label)).toEqual(["Facebook", "X", "WhatsApp", "Reddit", "LinkedIn", "Pinterest", "Email"]);
    expect(targets.find((target) => target.label === "Facebook")?.href).toContain("facebook.com/sharer");
    expect(targets.find((target) => target.label === "Pinterest")?.href).toContain("cover.png");
  });
});
