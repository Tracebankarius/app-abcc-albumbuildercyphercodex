import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

describe("system.abccReadiness", () => {
  it("reports configuration presence without returning secret values", async () => {
    const caller = appRouter.createCaller({ user: null } as TrpcContext);
    const result = await caller.system.abccReadiness();
    expect(result.product).toBe("ABCC");
    expect(result.note).toMatch(/No secret values/i);
    expect(Object.values(result.payments).every((value) => typeof value === "boolean")).toBe(true);
  });
});
