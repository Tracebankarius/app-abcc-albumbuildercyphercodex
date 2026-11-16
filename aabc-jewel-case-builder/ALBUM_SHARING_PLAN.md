# Album Sharing Separation Plan

## Product boundary

A **finished album** is a free, listener-only digital release. It can be copied and shared without an unlock code. Its only relationship to AABC is one clear, permanent **Get the Album Builder** link using the verified address `https://buymeacoffee.com/abcc`.

The **Album Builder** remains a separate creator tool. Editing, exporting, and creator access stay behind the existing code-gated support flow. A finished listener album must not expose Creator Studio, its unlock code, or editing controls.

## Sharing model

Each finished album will have two companion assets:

1. A listener-only HTML album, which opens from the square cover and contains the music, story, visuals, and the permanent Builder link.
2. A square 1200 × 1200 social card designed to read as an old-school CD/jewel case. This is the image uploaded to image-first networks or used as the link preview image.

For Facebook, Messenger, WhatsApp, LinkedIn, Discord, X, and similar link-preview platforms, the listener album also needs a public HTTPS URL and server-visible Open Graph metadata. The public URL provides the click-through experience; the social card provides the preview image.

Instagram feed posts cannot turn an uploaded square image into an interactive album. The practical flow is: upload the square social card as the post/reel artwork, then use the album URL via the profile link or an Instagram Story Link sticker. The album itself still remains completely free to receive and open.

## Implementation scope

- Export a listener-only album separately from the Builder.
- Add a public album URL field used for the canonical share destination.
- Add Open Graph and X-card metadata to listener exports when a public HTTPS destination and cover URL are supplied.
- Include the verified AABC Builder link, but exclude Creator Studio from listener exports.
- Produce a downloadable square CD-case social card.
- Add explicit sharing guidance that distinguishes link-preview platforms from image-first platforms.
- Keep all finished album sharing free and unlimited.
- Add a brief Web Audio jewel-case impact when a listener deliberately opens an album from its cover; it must never autoplay or affect track playback.
- Reveal a visible compact disc inside the opened jewel-case experience, using the selected square cover artwork as the disc label.
- Add a pull-out front-cover liner book. It will open on demand and organise lyrics, visual plates, mythology, and future creator-added pages without obscuring the free listening flow.
- Generalise the listener-facing release into a Jewel-Case Experience that can be configured as an album, birthday card, event invitation, programme, or another story-led gift. Music remains optional; its liner book becomes a flexible page system for event information, messages, schedules, images, lyrics, or mythology.
- Add Children’s Story, Bedtime Story, and Audiobook modes. These use the same physical-case metaphor but label playable items as chapters or story parts, making narration and illustrated pages the primary content.
- Use a flexible book-page system instead of fixed album-only sections. Creator-controlled pages can hold a welcome message, lyrics or chapters, images, mythology, event details, schedules, credits, or future content.
- Add an optional action card appropriate to the selected mode: for example RSVP and add-to-calendar for invitations, a personal greeting for birthday cards, or chapter navigation for narrated stories. Keep every action optional and recipient-facing content free to open.
- Preserve readable text and transcripts alongside audio in every mode so the experience works without sound and remains accessible.
- Add optional **onboarding**: a dismissible welcome guide that introduces first-time recipients to the case and its contents without forcing narration or autoplay.
- Add a presentation sequence. Creators choose the included items and their order; recipients can step through manually or use an automatic visual-page slide show, while audio remains manually controlled.
- Add **Pass-the-Case** sharing: each finished experience gets a square share card, a copyable personal invite link, and an optional reward path for genuine new openings. The default reward concept is a future-cat naming credit collected on a public honour board; it is deliberately playful, optional, and never blocks the free experience.
- Add optional **onboarding**: a welcoming guide that can introduce first-time recipients to the case and its contents. It must be dismissible and must not force narration or autoplay.
- Add a presentation sequence. Creators choose the included items and their order; recipients can step through manually or use an automatic slide show. Automatic mode will advance visual/pages only, with manual audio and narration controls retained.
- Add a brief Web Audio jewel-case impact when a listener deliberately opens an album from its cover; it must never autoplay or affect track playback.

## Current limitation

A downloaded HTML file can be copied freely, but its social preview will only appear when it is hosted at a public HTTPS URL. A social crawler does not read a file stored only on a phone, Drive, or inside a ZIP. The Builder can prepare the album and social card; a hosted destination is needed for tappable link previews.

