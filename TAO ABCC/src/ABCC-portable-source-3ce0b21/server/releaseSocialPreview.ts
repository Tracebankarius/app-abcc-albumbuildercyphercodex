import type { AbccReleaseManifest } from "../shared/releaseManifest";

const SOCIAL_CRAWLER_PATTERN = /facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|pinterest|redditbot|tiktok|snapchat/i;

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character] ?? character);
}

function absoluteUrl(value: string | null | undefined, origin: string) {
  if (!value) return undefined;
  try { return new URL(value, origin).toString(); }
  catch { return undefined; }
}

export function isSocialCrawler(userAgent: string | undefined) {
  return Boolean(userAgent && SOCIAL_CRAWLER_PATTERN.test(userAgent));
}

export function createReleaseSocialPreview(input: { slug: string; manifest: AbccReleaseManifest; canonicalOrigin: string }) {
  const canonicalUrl = new URL(`/r/${encodeURIComponent(input.slug)}`, input.canonicalOrigin).toString();
  const title = `${input.manifest.artist.name} — ${input.manifest.album.title}`;
  const description = input.manifest.album.socialMediaText || input.manifest.album.description || "Listen to this official ABCC release.";
  const image = absoluteUrl(input.manifest.album.socialMediaImage || input.manifest.album.artworkUrl, input.canonicalOrigin);
  const meta = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}">`,
    '<meta property="og:type" content="music.album">',
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}">`,
    '<meta property="og:site_name" content="Album Builder Cypher Codex">',
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    image ? `<meta property="og:image" content="${escapeHtml(image)}">` : "",
    image ? `<meta name="twitter:image" content="${escapeHtml(image)}">` : "",
  ].filter(Boolean).join("\n  ");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${meta}</head><body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><p>Official ABCC release: <a href="${escapeHtml(canonicalUrl)}">${escapeHtml(canonicalUrl)}</a></p></main></body></html>`;
}
