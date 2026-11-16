import { describe, expect, it } from "vitest";
import { getAbccStorageReadiness } from "./mediaStorage";

describe("ABCC media storage migration boundary", () => {
  it("uses the managed adapter by default and never implies that supplied external credentials have activated an unimplemented adapter", () => {
    expect(getAbccStorageReadiness({}).activeDriver).toBe("managed");
    const readiness = getAbccStorageReadiness({
      ABCC_STORAGE_DRIVER: "external_s3",
      ABCC_STORAGE_BUCKET: "owner-bucket",
      ABCC_STORAGE_REGION: "region",
      ABCC_STORAGE_ACCESS_KEY: "access",
      ABCC_STORAGE_SECRET_KEY: "secret",
    });
    expect(readiness.externalConfigurationPresent).toBe(true);
    expect(readiness.activeDriver).toBe("managed");
    expect(readiness.externalAdapterAvailable).toBe(false);
  });
});
