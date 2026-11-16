export type ExperienceType =
  | "album"
  | "birthday-card"
  | "invitation"
  | "programme"
  | "childrens-story"
  | "bedtime-story"
  | "audiobook";

export type BookPage = {
  title: string;
  body: string;
  imageUrl: string;
};

export type PresentationItem = {
  kind: "book" | "visual" | "chapter";
  index: number;
};

export type Track = {
  title: string;
  subtitle: string;
  audioUrl: string;
  filmClipUrl: string;
  note: string;
  lyrics: string;
};

export type AlbumData = {
  experienceType: ExperienceType;
  title: string;
  subtitle: string;
  artist: string;
  dedication: string;
  supportUrl: string;
  coverUrl: string;
  story: string;
  gallery: string[];
  tracks: Track[];
  bookPages: BookPage[];
  actionLabel: string;
  actionUrl: string;
  actionDetails: string;
  onboardingEnabled: boolean;
  onboardingTitle: string;
  onboardingMessage: string;
  onboardingAudioUrl: string;
  presentationItems: PresentationItem[];
  presentationAutoAdvanceMs: number;
  publicAlbumUrl: string;
};

export type ProjectSlot = {
  id: string;
  name: string;
  updatedAt: string;
  data: AlbumData;
};

export const ASSETS = {
  cover: "/manus-storage/album-builder-cover-placeholder_ff9e2772.png",
  detail: "/manus-storage/album-builder-gallery-detail_ada711e4.png",
  landscape: "/manus-storage/album-builder-gallery-landscape_41fcf3ed.png",
  schematic: "/manus-storage/album-builder-gallery-schematic_1a09191c.png",
  mark: "/manus-storage/album-builder-mark_b4731b6a.png",
  sampleAudio: "/manus-storage/harmonic-signal-01.wav",
};

export const AABC_SUPPORT_URL = "https://buymeacoffee.com/abcc";

export const EXPERIENCE_TYPES: Record<
  ExperienceType,
  {
    label: string;
    entryLabel: string;
    heading: [string, string];
    itemLabel: string;
    description: string;
  }
> = {
  album: {
    label: "Album",
    entryLabel: "Seven-track album reliquary",
    heading: ["A record", "for the hands."],
    itemLabel: "track",
    description:
      "seven signals, a visual sequence, liner-note mythology, and one direct route back to the artist.",
  },
  "birthday-card": {
    label: "Birthday Card",
    entryLabel: "Birthday keepsake case",
    heading: ["A gift", "to open."],
    itemLabel: "moment",
    description:
      "a personal message, photographs, spoken memories, and a small world made for one person.",
  },
  invitation: {
    label: "Invitation",
    entryLabel: "Invitation keepsake case",
    heading: ["An invitation", "to keep."],
    itemLabel: "moment",
    description:
      "event details, a welcome message, images, optional sound, and one clear place to respond.",
  },
  programme: {
    label: "Programme",
    entryLabel: "Programme keepsake case",
    heading: ["A programme", "to explore."],
    itemLabel: "section",
    description:
      "a running order, speakers or performers, visual material, and a keepsake record of the event.",
  },
  "childrens-story": {
    label: "Children’s Story",
    entryLabel: "Illustrated story case",
    heading: ["A story", "to enter."],
    itemLabel: "chapter",
    description:
      "narrated chapters, illustrated pages, readable words, and a world that can be opened again and again.",
  },
  "bedtime-story": {
    label: "Bedtime Story",
    entryLabel: "Bedtime story case",
    heading: ["A story", "for sleep."],
    itemLabel: "chapter",
    description:
      "gentle narrated chapters, illustrated pages, and text that remains available if sound is turned off.",
  },
  audiobook: {
    label: "Audiobook",
    entryLabel: "Audiobook case",
    heading: ["A book", "to hear."],
    itemLabel: "chapter",
    description:
      "spoken chapters, transcripts, visual plates, and notes gathered into a shareable listening object.",
  },
};

export const newTrack = (index: number): Track => ({
  title: `Track ${String(index).padStart(2, "0")}`,
  subtitle: index === 1 ? "Opening transmission" : `Signal ${String(index).padStart(2, "0")}`,
  audioUrl: index === 1 ? ASSETS.sampleAudio : "",
  filmClipUrl: "",
  note:
    "Use this field for an origin note, production detail, or a line of mythology. It appears under the player once the album is opened.",
  lyrics: "",
});

export const defaultAlbum: AlbumData = {
  experienceType: "album",
  title: "Violet Dossier // 07",
  subtitle: "A seven-track listening dossier",
  artist: "Damien Young (AABC Studio)",
  dedication: "Crafted in the personal Jewel-Case Studio — open the case, spin the disc, and pull out the liner book.",
  supportUrl: AABC_SUPPORT_URL,
  coverUrl: ASSETS.cover,
  story:
    "Begin your story here. This section is for the mythology, the reason the record exists, or the gift note that turns a collection of songs into an artefact. Keep it personal, readable, and deliberately strange if that suits the world of the album.",
  gallery: [
    ASSETS.detail,
    ASSETS.schematic,
    ASSETS.landscape,
    ASSETS.cover,
    ASSETS.detail,
    ASSETS.schematic,
    ASSETS.landscape,
  ],
  tracks: [
    {
      title: "01 — Metatron Calibration",
      subtitle: "Opening harmonic transmission (432 Hz)",
      audioUrl: ASSETS.sampleAudio,
      filmClipUrl: "",
      note: "Calibrated crystalline carrier signal generated inside the AABC sacred-geometry vault.",
      lyrics: "Thirteen circles held in gold,\nThrough the jewel-case light unfold.",
    },
    ...Array.from({ length: 6 }, (_, index) => newTrack(index + 2)),
  ],
  bookPages: [
    {
      title: "A note from the maker",
      body: "Use this pull-out page for a greeting, a dedication, event information, lyrics, or the opening of a story.",
      imageUrl: ASSETS.detail,
    },
    {
      title: "Liner Architecture & Credits",
      body: "Recorded and assembled in the AABC Personal Jewel-Case Builder. Every page in this booklet turns cleanly on phone or desktop.",
      imageUrl: ASSETS.schematic,
    },
  ],
  actionLabel: "Support the Artist",
  actionUrl: AABC_SUPPORT_URL,
  actionDetails: "Every finished jewel-case release is free to open and pass on.",
  onboardingEnabled: true,
  onboardingTitle: "Welcome to the case",
  onboardingMessage:
    "Open the jewel case, pull out the liner book, or start a guided presentation. You can explore quietly at your own pace.",
  onboardingAudioUrl: ASSETS.sampleAudio,
  presentationItems: [
    { kind: "book", index: 0 },
    { kind: "visual", index: 0 },
    { kind: "chapter", index: 0 },
  ],
  presentationAutoAdvanceMs: 6000,
  publicAlbumUrl: "",
};

export const PRESET_TEMPLATES: Record<string, { label: string; badge: string; data: AlbumData }> = {
  "carlos-showcase": {
    label: "Carlos Since Georgia (Showcase Album)",
    badge: "ALBUM",
    data: {
      ...defaultAlbum,
      experienceType: "album",
      title: "Carlos Since Georgia",
      subtitle: "Seven acoustic & electric field transmissions",
      artist: "Damien Young · AABC",
      dedication: "For those who still listen from the first track to the seventh without skipping.",
      coverUrl: ASSETS.cover,
      story:
        "Recorded between midnight storms and coastal mornings. This jewel-case edition holds the seven master tracks, liner-book lyrics, and seven visual plates in one self-contained artefact.",
      tracks: [
        {
          title: "Carlos Since Georgia",
          subtitle: "Opening acoustic transmission",
          audioUrl: ASSETS.sampleAudio,
          filmClipUrl: "",
          note: "First take on vintage condenser, uncut room resonance.",
          lyrics: "Down the highway past the pines,\nTracing old magnetic lines.",
        },
        {
          title: "Velvet Static on the Pacific",
          subtitle: "Second signal",
          audioUrl: ASSETS.sampleAudio,
          filmClipUrl: "",
          note: "Layered tape delay and warm bass harmonic.",
          lyrics: "Salt on the brass, rain on the glass,\nLet the midnight freight train pass.",
        },
        ...Array.from({ length: 5 }, (_, index) => newTrack(index + 3)),
      ],
    },
  },
  "new-album": {
    label: "New Music Album (7-Track Blank)",
    badge: "ALBUM",
    data: {
      ...defaultAlbum,
      experienceType: "album",
      title: "Untitled Album // 01",
      subtitle: "A seven-track listening dossier",
      artist: "Damien Young",
      dedication: "A personal note for the listener.",
    },
  },
  "birthday-card": {
    label: "Birthday / Keepsake Gift Card",
    badge: "GIFT CARD",
    data: {
      ...defaultAlbum,
      experienceType: "birthday-card",
      title: "Happy Birthday — A Keepsake Case",
      subtitle: "Voice notes, photographs, and memories to keep",
      artist: "From Damien",
      dedication: "Open the case and pull out the booklet for your birthday message and photos.",
      coverUrl: ASSETS.landscape,
      story:
        "Instead of a paper card that gets lost in a drawer, this jewel case holds voice messages, favourite songs, and photos from the year.",
      actionLabel: "Open Your Gift Note",
      actionUrl: "",
      actionDetails: "Play the voice greeting below or flip through the pull-out liner book.",
      tracks: [
        {
          title: "Birthday Voice Message",
          subtitle: "Personal spoken greeting",
          audioUrl: ASSETS.sampleAudio,
          filmClipUrl: "",
          note: "Tap play to hear your birthday message.",
          lyrics: "Wishing you the brightest year ahead — full of music, laughter, and good company.",
        },
        {
          title: "Anthem for the Year Ahead",
          subtitle: "Featured celebration track",
          audioUrl: "",
          filmClipUrl: "",
          note: "Add a favourite song or memory recording here.",
          lyrics: "",
        },
      ],
    },
  },
  invitation: {
    label: "Event / Gathering Invitation",
    badge: "INVITE",
    data: {
      ...defaultAlbum,
      experienceType: "invitation",
      title: "You’re Invited — Private Gathering",
      subtitle: "Date, location, programme & RSVP inside",
      artist: "Hosted by Damien",
      dedication: "Tap the cover to open the event schedule, map notes, and RSVP link.",
      coverUrl: ASSETS.schematic,
      story:
        "All the details for the evening are held inside this case: arrival time, music, what to bring, and one tap to RSVP.",
      actionLabel: "Confirm Your RSVP",
      actionUrl: "mailto:architech4444@gmail.com?subject=RSVP",
      actionDetails: "Tap above to confirm your spot or let us know any dietary notes.",
      tracks: [
        {
          title: "Welcome & Arrival Details",
          subtitle: "7:00 PM — Doors & welcome drink",
          audioUrl: ASSETS.sampleAudio,
          filmClipUrl: "",
          note: "Address, parking, and entry code inside the liner book.",
          lyrics: "Arrive from 7:00 PM. Bring warm layers and an open ear.",
        },
      ],
    },
  },
  "bedtime-story": {
    label: "Bedtime Story / Audiobook",
    badge: "STORY",
    data: {
      ...defaultAlbum,
      experienceType: "bedtime-story",
      title: "The Lantern by the Quiet River",
      subtitle: "A narrated bedtime story with illustrated plates",
      artist: "Narrated by Damien",
      dedication: "Listen with the lights low, or read the chapters quietly from the pull-out book.",
      coverUrl: ASSETS.detail,
      story:
        "Each chapter can be played aloud or read from the liner book with the sound turned off.",
      tracks: [
        {
          title: "Chapter I — The Silver Bridge",
          subtitle: "Opening narration",
          audioUrl: ASSETS.sampleAudio,
          filmClipUrl: "",
          note: "Read slowly at dusk.",
          lyrics: "At the edge of the town where the streetlights ended, the river carried the last gold of the afternoon...",
        },
        {
          title: "Chapter II — The Clockwork Owl",
          subtitle: "Second chapter",
          audioUrl: "",
          filmClipUrl: "",
          note: "Second chapter narration.",
          lyrics: "High in the cedar boughs, two amber lenses blinked awake as the first star rose...",
        },
      ],
    },
  },
};

export const DRAFT_STORAGE_KEY = "jewel_case_draft_v1";
export const LEGACY_DRAFT_KEY = "seven-track-album-builder";
export const PROJECTS_STORAGE_KEY = "aabc_jewel_case_projects_v1";
export const ACTIVE_PROJECT_ID_KEY = "aabc_jewel_case_active_project_v1";

// IndexedDB helper for large phone audio/image uploads so they persist across reloads
const IDB_NAME = "aabc_jewel_case_media_db";
const IDB_STORE = "media_files";

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaDataUrl(key: string, dataUrl: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(dataUrl, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback silently if IndexedDB is unavailable
  }
}

export async function loadMediaDataUrl(key: string): Promise<string | null> {
  try {
    const db = await openMediaDb();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as string) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// Generic IndexedDB key/value store for the full project library (large phone media as data URLs)
export async function idbSet(key: string, value: unknown): Promise<boolean> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

export async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openMediaDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export function normaliseAlbum(input: Partial<AlbumData> | null | undefined): AlbumData {
  const merged = { ...defaultAlbum, ...(input || {}) } as AlbumData;
  merged.tracks = (Array.isArray(merged.tracks) && merged.tracks.length ? merged.tracks : defaultAlbum.tracks).map((t, i) => ({ ...newTrack(i + 1), ...t }));
  merged.gallery = Array.isArray(merged.gallery) ? merged.gallery : defaultAlbum.gallery;
  merged.bookPages = Array.isArray(merged.bookPages) ? merged.bookPages : defaultAlbum.bookPages;
  merged.presentationItems = Array.isArray(merged.presentationItems) ? merged.presentationItems : defaultAlbum.presentationItems;
  if (!EXPERIENCE_TYPES[merged.experienceType]) merged.experienceType = "album";
  return merged;
}
