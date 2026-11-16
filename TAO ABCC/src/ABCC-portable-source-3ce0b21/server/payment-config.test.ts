import { describe, expect, it } from "vitest";
import { getAbccPaymentReadiness, resolveAbccPaymentConfig } from "./paymentConfig";

describe("ABCC canonical payment configuration", () => {
  it("prefers canonical ABCC names while accepting legacy aliases only as a migration fallback", () => {
    const config = resolveAbccPaymentConfig({
      ABCC_APP_URL: "https://abcc.example",
      ABCC_STRIPE_SECRET_KEY: "canonical-secret",
      STRIPE_SECRET_KEY: "legacy-secret",
[REDACTED by stack upload 2026-11-16: possible secret (generic-password-assign)]
      ABCC_CREATOR_PRICE_ID: "creator-price",
      ABCC_MASTER_PRICE_ID: "master-price",
      ABCC_LIFETIME_PRICE_ID: "lifetime-price",
    });
    expect(config.stripeSecretKey).toBe("canonical-secret");
    expect(config.priceIds).toEqual({ creator: "creator-price", master: "master-price", lifetime: "lifetime-price" });
    expect(getAbccPaymentReadiness(config)).toEqual({ checkoutConfigured: true, webhookConfigured: true, appUrlConfigured: true, pricesConfigured: true });
  });

  it("keeps payment operations disabled when required configuration is absent", () => {
    const config = resolveAbccPaymentConfig({ ABCC_APP_URL: "http://localhost:3000" });
    expect(getAbccPaymentReadiness(config)).toEqual({ checkoutConfigured: false, webhookConfigured: false, appUrlConfigured: false, pricesConfigured: false });
  });
});
