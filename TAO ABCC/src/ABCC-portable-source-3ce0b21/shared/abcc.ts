export const ABCC_PLANS = {
  free: {
    name: "Free",
    priceLabel: "$0",
    allowance: 10,
    allowanceLabel: "10 album projects each year",
    watermarkRemoved: false,
    recurring: false,
  },
  creator: {
    name: "Creator",
    priceLabel: "$3.33 / year",
    allowance: 30,
    allowanceLabel: "30 album projects each year",
    watermarkRemoved: false,
    recurring: true,
  },
  master: {
    name: "Master",
    priceLabel: "$44 / year",
    allowance: null,
    allowanceLabel: "Unlimited album projects",
    watermarkRemoved: true,
    recurring: true,
  },
  lifetime: {
    name: "Lifetime",
    priceLabel: "$111.11 once",
    allowance: null,
    allowanceLabel: "Unlimited album projects",
    watermarkRemoved: true,
    recurring: false,
  },
} as const;

export type AbccPlanKey = keyof typeof ABCC_PLANS;

export const ABCC_RULES = {
  productName: "Album Builder Cypher Codex",
  shortName: "ABCC",
  tagline: "Build, protect, and package your music.",
  maxTracksPerAlbum: 21,
  quietGraceMonths: 3,
  attentionGraceMonths: 3,
} as const;
