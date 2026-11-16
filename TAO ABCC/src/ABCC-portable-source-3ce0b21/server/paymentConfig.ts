import { ENV } from "./_core/env";

export type AbccPaymentConfig = {
  appUrl: string;
  stripeSecretKey: string;
  stripeWebhookSecret: string;
  priceIds: { creator: string; master: string; lifetime: string };
};

function firstValue(env: NodeJS.ProcessEnv, ...keys: string[]) {
  return keys.map((key) => env[key]?.trim()).find(Boolean) ?? "";
}

export function resolveAbccPaymentConfig(env: NodeJS.ProcessEnv = process.env): AbccPaymentConfig {
  return {
    appUrl: firstValue(env, "ABCC_APP_URL", "APP_URL", "VITE_APP_URL") || ENV.appUrl,
    stripeSecretKey: firstValue(env, "ABCC_STRIPE_SECRET_KEY", "STRIPE_SECRET_KEY"),
    stripeWebhookSecret: firstValue(env, "ABCC_STRIPE_WEBHOOK_SECRET", "STRIPE_WEBHOOK_SECRET"),
    priceIds: {
      creator: firstValue(env, "ABCC_CREATOR_PRICE_ID", "STRIPE_CREATOR_PRICE_ID"),
      master: firstValue(env, "ABCC_MASTER_PRICE_ID", "STRIPE_MASTER_PRICE_ID"),
      lifetime: firstValue(env, "ABCC_LIFETIME_PRICE_ID", "STRIPE_LIFETIME_PRICE_ID"),
    },
  };
}

export function getAbccPaymentReadiness(config = resolveAbccPaymentConfig()) {
  return {
    checkoutConfigured: Boolean(config.stripeSecretKey && config.appUrl),
    webhookConfigured: Boolean(config.stripeSecretKey && config.stripeWebhookSecret),
    appUrlConfigured: Boolean(config.appUrl && !config.appUrl.includes("localhost")),
    pricesConfigured: Boolean(config.priceIds.creator && config.priceIds.master && config.priceIds.lifetime),
  };
}
