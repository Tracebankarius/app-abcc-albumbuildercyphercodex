# ABCC Research: Portable Release, Offline Playback, Sharing, and Integrity

## Purpose

This note turns external standards and practitioner guidance into implementation decisions for **Album Builder Cypher Codex (ABCC)**. It separates what a portable web release can genuinely provide from claims it should never make.

## Research-Driven Decisions

| Product need | Evidence | ABCC implementation decision |
|---|---|---|
| Offline use | PWAs can use service workers and Cache APIs to make visited assets available offline; manifests support installable app metadata. [1] [2] | Use a PWA/service-worker layer for the hosted ABCC builder and hosted releases. For a transferable album, export a **ZIP folder** containing `index.html`, `release-manifest.json`, artwork, and media files. A single all-in-one HTML export is reserved for small releases because embedded media increases file size quickly. |
| Audio playback | Native `<audio>` is broadly available. Multiple `<source>` files permit codec fallback; `preload="metadata"` is a sensible performance default; autoplay should be opt-in. [3] | Every release should supply explicit MIME types, default to metadata-only preloading, offer a direct download link, and never auto-play music. Playback UI may be custom, but the underlying native audio element remains the durable fallback. |
| Social sharing | Open Graph uses server-readable `og:title`, `og:type`, `og:image`, and `og:url`; music-specific album/song fields exist. [4] | A hosted public release URL needs a server-rendered or statically generated document head. An offline ZIP cannot make a remote social preview on its own, so it should carry a canonical hosted-release URL when one exists. |
| Device sharing | Web Share requires HTTPS, a user click, and browser support; it can share links, text, and selected files. [5] | The ABCC Share button should prefer `navigator.share()` after a deliberate user click, then fall back to copying the canonical release URL. Never promise that every browser will show the native share sheet. |
| Official-edition verification | SHA-256 creates a fixed-size digest that makes changes to the hashed manifest detectable, but a digest alone does not prove authorship. [6] | Keep the server-created SHA-256 `manifestHash` for version comparison and edition integrity. Describe it as a way to verify that a release matches the published ABCC manifest—not DRM and not proof that local files cannot be edited. |

## Practical Architecture

> **Hosted release:** public URL, server-generated Open Graph head, canonical manifest, optional service-worker cache, streaming media from object storage.

> **Portable release:** downloadable ZIP containing `index.html`, `release-manifest.json`, `assets/cover.*`, and `media/track-*.*`; it runs without a server after extraction and retains the ABCC Share/Build invitation.

> **Official edition:** a versioned manifest stored by ABCC, a deterministic manifest hash, an immutable public slug, and a later edition rather than silently overwriting a release.

This split gives ABCC both free movement of albums and credible source-of-truth releases. A portable file works locally; a public URL supplies social previews and canonical verification.

## First Implementation Increment

1. Define a release-manifest contract containing album metadata, artwork, track ordering, media paths, lyrics, credits, styling tokens, public URL, and ABCC invitation text.
2. Generate a ZIP-compatible folder export from that manifest.
3. Use the same manifest to render the public `/r/:slug` route.
4. Add a service worker and install manifest to the hosted app only after the basic export has browser coverage tests.
5. Add server-rendered/static per-release Open Graph pages after the independent hosting migration, because a client-only SPA head is insufficient for reliable social crawlers.

## Implemented Intake Boundary

The ABCC studio now reads a selected local audio file’s available embedded metadata in the browser and presents it as editable JSON before any publication. The inspection path deliberately does **not** upload the original file; it keeps the creator in control while the independent object-storage adapter is still pending. A later storage module will attach the audio bytes to the already editable track record rather than replacing the metadata workflow.

## Research Constraints

The recommended model avoids three misleading promises. First, no technical control can stop a recipient from altering a local copy; ABCC identifies the official edition rather than blocking every modification. Second, offline caching is browser- and storage-policy-dependent; a standalone ZIP is the reliable offline transfer format. Third, social preview support depends on the receiving platform and its crawler, so hosted release URLs—not locally opened files—are the canonical sharing target.

## References

[1]: [MDN — Progressive web apps](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps)
[2]: [MDN — Web application manifest](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest)
[3]: [MDN — `<audio>` element](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/audio)
[4]: [Open Graph protocol](https://ogp.me/)
[5]: [MDN — Web Share API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API)
[6]: [MDN — `SubtleCrypto.digest()`](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest)
[7]: [Fireship — Progressive Web Apps in 100 Seconds](https://www.youtube.com/watch?v=sFsRylCQblw)
