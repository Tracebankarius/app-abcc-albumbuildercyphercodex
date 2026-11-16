import type { AbccReleaseManifest } from "../shared/releaseManifest";
import { normalizeAbccLayoutTemplate } from "../shared/layoutTemplates";
import { parseAbccSocialLinks } from "../shared/releaseManifest";

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  })[character] ?? character);
}

/**
 * Renders a dependency-free listener page from an immutable release manifest.
 * Audio URLs remain external unless a later ZIP export copies media files beside
 * this HTML file. The rendered edition remains verifiable by its manifest hash.
 */
export function createStandaloneReleaseHtml(input: {
  manifest: AbccReleaseManifest;
  manifestHash: string | null;
  canonicalUrl?: string;
  mediaUrlOverrides?: Record<string, string>;
}) {
  const { manifest, manifestHash, canonicalUrl = "", mediaUrlOverrides = {} } = input;
  const localUrl = (url: string | null | undefined) => url ? mediaUrlOverrides[url] ?? url : undefined;
  const title = escapeHtml(`${manifest.artist.name} — ${manifest.album.title}`);
  const description = escapeHtml(manifest.album.description ?? manifest.album.socialMediaText ?? "A published ABCC release.");
  const artworkUrl = localUrl(manifest.album.artworkUrl);
  const geometryUrl = localUrl(manifest.album.presentation.geometryAssetUrl);
  const layoutTemplate = normalizeAbccLayoutTemplate(manifest.album.presentation.layoutTemplate);
  const artworkPosition = `${Math.max(0, Math.min(100, Number(manifest.album.presentation.artworkPositionX) || 50))}% ${Math.max(0, Math.min(100, Number(manifest.album.presentation.artworkPositionY) || 50))}%`;
  const textAlignment = manifest.album.presentation.textAlignment === "center" || manifest.album.presentation.textAlignment === "right" ? manifest.album.presentation.textAlignment : "left";
  const textOffsetX = Math.max(-30, Math.min(30, Number(manifest.album.presentation.textOffsetX) || 0));
  const textOffsetY = Math.max(-30, Math.min(30, Number(manifest.album.presentation.textOffsetY) || 0));
  const artwork = artworkUrl ? `<img class="cover" src="${escapeHtml(artworkUrl)}" alt="${escapeHtml(`${manifest.album.title} artwork`)}" />` : `<div class="cover fallback">ABCC</div>`;
  const geometry = geometryUrl ? `<img class="geometry" src="${escapeHtml(geometryUrl)}" alt="" />` : "";
  const visibleTracks = manifest.tracks.filter((track) => !track.isSecret);
  const secretTracks = manifest.tracks.filter((track) => track.isSecret);
  const trackHtml = (track: AbccReleaseManifest["tracks"][number]) => `
    <article class="track">
      <div class="track-title"><span>${String(track.number).padStart(2, "0")}</span><strong>${escapeHtml(track.title)}</strong></div>
      ${localUrl(track.audioUrl) ? `<audio controls preload="metadata" src="${escapeHtml(localUrl(track.audioUrl) ?? "")}"><a href="${escapeHtml(localUrl(track.audioUrl) ?? "")}">Download ${escapeHtml(track.title)}</a></audio>` : `<p class="muted">Audio file not attached to this edition.</p>`}
      ${track.lyrics ? `<details><summary>Lyrics</summary><pre>${escapeHtml(track.lyrics)}</pre></details>` : ""}
    </article>`;
  const manifestJson = JSON.stringify(manifest).replace(/</g, "\\u003c");
  const inviteUrl = canonicalUrl ? `${canonicalUrl.replace(/\/$/, "")}${manifest.invitation.path}` : manifest.invitation.path;
  const showAttribution = manifest.attribution?.required !== false;
  const attributionLabel = manifest.attribution?.label || "Built with Album Builder Cypher Codex (ABCC)";
  const artistLinks = parseAbccSocialLinks(manifest.artist.links);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <meta name="description" content="${description}" />
  <style>
    :root { --bg: ${escapeHtml(manifest.album.presentation.background ?? "#050807")}; --fg: ${escapeHtml(manifest.album.presentation.foreground ?? "#f7edd1")}; --gold: ${escapeHtml(manifest.album.presentation.accent ?? "#d4af37")}; --cyan: #75e8ff; --cover-position: ${escapeHtml(artworkPosition)}; --text-align: ${escapeHtml(textAlignment)}; --text-offset-x: ${textOffsetX}%; --text-offset-y: ${textOffsetY}%; }
    * { box-sizing: border-box; } body { margin: 0; background: radial-gradient(circle at 75% 0%, rgba(0,200,240,.13), transparent 28%), var(--bg); color: var(--fg); font-family: ${escapeHtml(manifest.album.presentation.fontFamily ?? "ui-sans-serif, system-ui, sans-serif")}; }
    main { width: min(100% - 2rem, 760px); margin: 0 auto; padding: 3rem 0 7rem; } .hero { position:relative; overflow:hidden; display:grid; grid-template-columns: 180px 1fr; gap: 1.5rem; align-items:end; padding:1rem; border-radius:1.25rem; } .hero > :not(.geometry) { position:relative; z-index:1; } .hero > div { text-align:var(--text-align); transform:translate(var(--text-offset-x),var(--text-offset-y)); } .geometry { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:.16; mix-blend-mode:screen; pointer-events:none; } .cover { width:100%; aspect-ratio:1; object-fit:cover; object-position:var(--cover-position); border-radius:1.25rem; border:1px solid color-mix(in srgb, var(--gold) 55%, transparent); box-shadow: 0 0 44px rgba(0,210,255,.13); } .fallback { display:grid; place-items:center; font-weight:800; letter-spacing:.2em; background:linear-gradient(135deg,#172526,#080b0b); color:var(--gold); }
    h1 { margin:.4rem 0; font-size:clamp(2rem,7vw,4rem); line-height:.96; } .brand { display:flex; align-items:center; gap:.6rem; margin:0 0 1.25rem; color:color-mix(in srgb,var(--fg) 76%,transparent); font-size:.68rem; font-weight:800; letter-spacing:.18em; } .brand-mark { display:grid; width:1.7rem; height:1.7rem; place-items:center; border:1px solid color-mix(in srgb,var(--gold) 58%,transparent); border-radius:.45rem; color:var(--gold); letter-spacing:0; } .eyebrow, .muted { color: color-mix(in srgb, var(--fg) 65%, transparent); } .eyebrow { color: var(--cyan); letter-spacing:.15em; font-size:.75rem; font-weight:800; } .artist-links { display:flex; flex-wrap:wrap; gap:.5rem; margin-top:1rem; } .artist-links a { border:1px solid color-mix(in srgb,var(--cyan) 35%,transparent); border-radius:99rem; padding:.36rem .65rem; color:var(--cyan); font-size:.78rem; text-decoration:none; } .track { margin-top:1rem; padding:1.1rem; border:1px solid color-mix(in srgb, var(--gold) 25%, transparent); border-radius:1rem; background:rgba(0,0,0,.22); } .track-title { display:flex; gap:.75rem; align-items:center; margin-bottom:.7rem; } .track-title span { color:var(--gold); font-size:.78rem; font-weight:800; } audio { width:100%; } details { margin-top:.8rem; } summary { cursor:pointer; color:var(--cyan); } pre { white-space:pre-wrap; font:inherit; line-height:1.65; } .secret { margin-top:1rem; padding:1rem; border:1px dashed color-mix(in srgb, var(--cyan) 45%, transparent); border-radius:1rem; } .actions { position:fixed; inset:auto 0 0; padding:.8rem 1rem; background:rgba(5,8,7,.9); backdrop-filter:blur(16px); border-top:1px solid color-mix(in srgb, var(--gold) 22%, transparent); display:flex; justify-content:center; gap:.75rem; } button,.build { border:0; border-radius:.75rem; padding:.8rem 1rem; font:inherit; font-weight:800; cursor:pointer; } button { background:transparent; color:var(--fg); border:1px solid color-mix(in srgb, var(--gold) 50%, transparent); } .build { background:var(--gold); color:#10110a; text-decoration:none; } .hash { margin-top:2rem; font: 0.75rem ui-monospace, monospace; color: color-mix(in srgb,var(--fg) 45%,transparent); overflow-wrap:anywhere; }
    body.template-gallery .hero { grid-template-columns:1fr 180px; } body.template-gallery .cover { order:2; } body.template-gallery .hero > div { order:1; } body.template-codex .hero { grid-template-columns:1fr; text-align:center; } body.template-codex .cover { max-width:360px; margin:0 auto; } body.template-codex .hero > div { max-width:620px; margin:0 auto; } .interference { pointer-events:none; position:fixed; inset:0; z-index:20; opacity:0; background:repeating-linear-gradient(120deg,rgba(0,221,255,0) 0 9px,rgba(116,239,255,.20) 10px 11px,rgba(235,192,78,.13) 12px 14px,rgba(0,0,0,0) 15px 26px); mix-blend-mode:screen; transition:opacity 120ms ease-out; } @media (prefers-reduced-motion:no-preference){ body.interference-active .interference{opacity:.8;animation:interference 520ms cubic-bezier(.23,1,.32,1) both}@keyframes interference{0%{transform:translate3d(-1%,0,0) skewX(-1deg);filter:hue-rotate(0deg)}35%{transform:translate3d(1%,-.5%,0) skewX(1.5deg);filter:hue-rotate(62deg)}100%{transform:translate3d(0,0,0);filter:hue-rotate(0deg)}} } @media (max-width:560px){ main{padding-top:1.5rem}.hero,body.template-gallery .hero{grid-template-columns:1fr}.cover{max-width:230px}.actions{justify-content:stretch}.actions>*{flex:1;text-align:center} }
  </style>
</head>
<body class="template-${layoutTemplate}">
  <span aria-hidden="true" class="interference"></span>
  <main>
    <p class="brand"><span class="brand-mark">AB</span> ABCC / ALBUM BUILDER CYPHER CODEX</p>
    <section class="hero">${geometry}${artwork}<div><p class="eyebrow">OFFICIAL ABCC EDITION · V${manifest.release.version}</p><h1>${escapeHtml(manifest.album.title)}</h1><p>${escapeHtml(manifest.artist.name)}</p>${artistLinks.length ? `<nav class="artist-links" aria-label="Creator links">${artistLinks.map((link) => `<a href="${escapeHtml(link.url)}" target="_blank" rel="noreferrer">${escapeHtml(link.label)}</a>`).join("")}</nav>` : ""}<p class="muted">${description}</p></div></section>
    <section aria-label="Track list">${visibleTracks.map(trackHtml).join("\n") || `<p class="muted">No public tracks are attached to this edition yet.</p>`}</section>
    ${secretTracks.length ? `<section class="secret"><button id="reveal">Reveal ${secretTracks.length} sealed bonus ${secretTracks.length === 1 ? "track" : "tracks"}</button><div id="secrets" hidden>${secretTracks.map(trackHtml).join("\n")}</div></section>` : ""}
    ${showAttribution ? `<p class="attribution">${escapeHtml(attributionLabel)}</p>` : ""}
    <details class="hash"><summary>Verify this official edition</summary><p>Manifest SHA-256: ${escapeHtml(manifestHash ?? "not recorded")}</p><p>This value checks whether an edition manifest matches the official published record. It does not prevent copying, prove authorship by itself, or function as DRM.</p></details>
    <details class="share-targets"><summary>More ways to share</summary><div id="share-target-list"></div><p class="muted">Use Share album for installed mobile apps such as TikTok, Instagram, and Snapchat.</p></details>
  </main>
  <nav class="actions" aria-label="Release actions"><button id="share">Share album</button><a class="build" href="${escapeHtml(inviteUrl)}">${escapeHtml(manifest.invitation.label)}</a></nav>
  <script id="abcc-manifest" type="application/json">${manifestJson}</script>
  <script>
    const canonicalUrl = ${JSON.stringify(canonicalUrl)};
    document.getElementById('share').addEventListener('click', async () => { const data = { title: document.title, text: ${JSON.stringify(`Listen to ${manifest.artist.name} — ${manifest.album.title}`)}, url: canonicalUrl || location.href }; try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(data.url); alert('Link copied'); } } catch (error) { if (error?.name !== 'AbortError') alert('Sharing is unavailable in this browser.'); } });
    const shareUrl = canonicalUrl || location.href;
    const shareText = ${JSON.stringify(`Listen to ${manifest.artist.name} — ${manifest.album.title}`)};
    const shareTargets = [
      ['Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(shareUrl)],
      ['X', 'https://x.com/intent/post?text=' + encodeURIComponent(shareText) + '&url=' + encodeURIComponent(shareUrl)],
      ['WhatsApp', 'https://wa.me/?text=' + encodeURIComponent(shareText + ' ' + shareUrl)],
      ['Reddit', 'https://www.reddit.com/submit?url=' + encodeURIComponent(shareUrl) + '&title=' + encodeURIComponent(document.title)],
      ['LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(shareUrl)],
      ['Pinterest', 'https://www.pinterest.com/pin/create/button/?url=' + encodeURIComponent(shareUrl) + '&description=' + encodeURIComponent(shareText)],
      ['Email', 'mailto:?subject=' + encodeURIComponent(document.title) + '&body=' + encodeURIComponent(shareText + '\n\n' + shareUrl)],
    ];
    document.getElementById('share-target-list').innerHTML = shareTargets.map(([label, href]) => '<a target="_blank" rel="noreferrer" href="' + href + '">' + label + '</a>').join(' · ');
    document.getElementById('reveal')?.addEventListener('click', () => { document.getElementById('secrets').hidden = false; document.getElementById('reveal').hidden = true; });
    let interferenceTimer; const signalInterference = () => { if (matchMedia?.('(prefers-reduced-motion: reduce)').matches) return; document.body.classList.add('interference-active'); clearTimeout(interferenceTimer); interferenceTimer = setTimeout(() => document.body.classList.remove('interference-active'), 520); }; document.addEventListener('contextmenu', signalInterference); document.addEventListener('dragstart', signalInterference);
  </script>
</body>
</html>`;
}
