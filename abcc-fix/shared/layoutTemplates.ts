export const ABCC_LAYOUT_TEMPLATES = [
  { id: "sleeve", label: "Archive sleeve", description: "Classic cover-and-notes composition." },
  { id: "gallery", label: "Luminous gallery", description: "Artwork-forward release card with the notes alongside it." },
  { id: "codex", label: "Cypher codex", description: "Centered ceremonial edition with the cover above the release text." },
] as const;

export type AbccLayoutTemplate = (typeof ABCC_LAYOUT_TEMPLATES)[number]["id"];

export function normalizeAbccLayoutTemplate(value: unknown): AbccLayoutTemplate {
  return ABCC_LAYOUT_TEMPLATES.some((template) => template.id === value) ? value as AbccLayoutTemplate : "sleeve";
}
