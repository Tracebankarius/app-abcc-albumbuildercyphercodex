export const ABCC = {
  name: "Album Builder Cypher Codex",
  shortName: "ABCC",
  tagline: "Build, protect, and package your music.",
  plans: {
    free: { name: "Free", priceLabel: "$0", allowanceLabel: "10 album projects each year", watermarkRemoved: false },
    creator: { name: "Creator", priceLabel: "$3.33 / year", allowanceLabel: "30 album projects each year", watermarkRemoved: false },
    master: { name: "Master", priceLabel: "$44 / year", allowanceLabel: "Unlimited album projects", watermarkRemoved: true },
    lifetime: { name: "Lifetime", priceLabel: "$111.11 once", allowanceLabel: "Unlimited album projects", watermarkRemoved: true },
  },
} as const;

export type AbccPlanKey = keyof typeof ABCC.plans;
