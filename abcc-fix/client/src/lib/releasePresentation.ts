import { normalizeAbccLayoutTemplate } from "@shared/layoutTemplates";

export type HostedReleasePresentation = {
  background?: string;
  foreground?: string;
  accent?: string;
  geometryAssetUrl?: string | null;
  glowIntensity?: number;
  layoutTemplate?: string;
  artworkPositionX?: number;
  artworkPositionY?: number;
  textAlignment?: string;
  textOffsetX?: number;
  textOffsetY?: number;
};

/** Converts an immutable manifest presentation into safe React inline styles for the hosted listener page. */
export function getHostedReleaseVisual(presentation: HostedReleasePresentation) {
  const layoutTemplate = normalizeAbccLayoutTemplate(presentation.layoutTemplate);
  const textAlignment = presentation.textAlignment === "center" || presentation.textAlignment === "right" ? presentation.textAlignment : "left";
  const layout = {
    sleeve: { sectionClass: "md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]", artClass: "", copyClass: "" },
    gallery: { sectionClass: "md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]", artClass: "md:order-2", copyClass: "md:order-1" },
    codex: { sectionClass: "max-w-3xl md:grid-cols-1", artClass: "mx-auto w-full max-w-lg", copyClass: "mx-auto max-w-2xl text-center" },
  }[layoutTemplate];
  return {
    layoutTemplate,
    textAlignment,
    textAlignmentClass: textAlignment === "center" ? "text-center" : textAlignment === "right" ? "text-right" : "text-left",
    ...layout,
    pageStyle: {
      backgroundColor: presentation.background ?? "#050807",
      color: presentation.foreground ?? "#f6efdb",
    },
    heroStyle: presentation.geometryAssetUrl
      ? {
          backgroundImage: `linear-gradient(rgba(5,8,7,.42), rgba(5,8,7,.52)), url(${presentation.geometryAssetUrl})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }
      : undefined,
    headingStyle: {
      color: presentation.accent ?? "#fff1be",
      textShadow: Number(presentation.glowIntensity) > 0
        ? `0 0 ${Math.max(8, Number(presentation.glowIntensity) / 2)}px rgba(80,225,255,.35)`
        : undefined,
    },
    artworkStyle: {
      objectPosition: `${Math.max(0, Math.min(100, Number(presentation.artworkPositionX) || 50))}% ${Math.max(0, Math.min(100, Number(presentation.artworkPositionY) || 50))}%`,
    },
    textStyle: {
      transform: `translate(${Math.max(-30, Math.min(30, Number(presentation.textOffsetX) || 0))}%, ${Math.max(-30, Math.min(30, Number(presentation.textOffsetY) || 0))}%)`,
    },
  };
}
