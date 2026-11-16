import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Download, ImageIcon, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AudioTagFields, ImportedAudioMetadata } from "@/lib/audioMetadata";

type FieldKey = keyof AudioTagFields;
const FIELDS: Array<{ key: FieldKey; label: string; numeric?: boolean }> = [
  { key: "title", label: "Title" },
  { key: "artist", label: "Artist" },
  { key: "album", label: "Album" },
  { key: "albumArtist", label: "Album artist" },
  { key: "trackNumber", label: "Track number", numeric: true },
  { key: "trackTotal", label: "Track total", numeric: true },
  { key: "year", label: "Year", numeric: true },
  { key: "genre", label: "Genre" },
  { key: "comment", label: "Comment" },
];

type Draft = Record<FieldKey, string>;
const toDraft = (tags: AudioTagFields): Draft => Object.fromEntries(FIELDS.map(({ key }) => [key, tags[key] === null ? "" : String(tags[key])])) as Draft;

/** Shows exactly what the loaded file contains, and exports a NEW tagged copy (the source file is never changed). */
export function AudioTagPanel(props: {
  file: File;
  imported: ImportedAudioMetadata;
  albumDefaults: { album: string; albumArtist: string; trackNumber: number; trackTotal: number };
}) {
  const { file, imported, albumDefaults } = props;
  const [draft, setDraft] = useState<Draft>(() => toDraft(imported.tags));
  const [coverMode, setCoverMode] = useState<"keep" | "replace" | "remove">("keep");
  const [newCover, setNewCover] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => { setDraft(toDraft(imported.tags)); setCoverMode("keep"); setNewCover(null); setStatus(null); }, [imported]);

  const embeddedCoverUrl = useMemo(() => (imported.cover ? URL.createObjectURL(new Blob([imported.cover.data as BlobPart], { type: imported.cover.mime })) : null), [imported.cover]);
  const newCoverUrl = useMemo(() => (newCover ? URL.createObjectURL(newCover) : null), [newCover]);
  useEffect(() => () => { if (embeddedCoverUrl) URL.revokeObjectURL(embeddedCoverUrl); }, [embeddedCoverUrl]);
  useEffect(() => () => { if (newCoverUrl) URL.revokeObjectURL(newCoverUrl); }, [newCoverUrl]);

  const hasAnyTag = FIELDS.some(({ key }) => imported.tags[key] !== null);

  const fillFromAlbum = () => setDraft((current) => ({
    ...current,
    album: albumDefaults.album || current.album,
    albumArtist: albumDefaults.albumArtist || current.albumArtist,
    artist: current.artist || albumDefaults.albumArtist,
    trackNumber: String(albumDefaults.trackNumber),
    trackTotal: String(albumDefaults.trackTotal),
  }));

  const exportTagged = async () => {
    const tags: Record<string, string | number | null> = {};
    for (const { key, numeric } of FIELDS) {
      const value = draft[key].trim();
      if (numeric) {
        if (value && !/^\d{1,4}$/.test(value)) { setStatus({ tone: "error", text: `${key === "year" ? "Year" : "Track number and total"} must be a whole number.` }); return; }
        tags[key] = value ? Number(value) : null;
      } else tags[key] = value || null;
    }
    if (coverMode === "replace" && !newCover) { setStatus({ tone: "error", text: "Choose a JPEG or PNG cover image first, or keep the existing cover." }); return; }
    const form = new FormData();
    form.set("audio", file, file.name);
    form.set("tags", JSON.stringify(tags));
    form.set("coverMode", coverMode);
    if (coverMode === "replace" && newCover) form.set("cover", newCover, newCover.name);
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/audio/tag", { method: "POST", body: form, credentials: "include" });
      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: `Export failed (${response.status}).` }));
        setStatus({ tone: "error", text: body.error ?? `Export failed (${response.status}).` });
        return;
      }
      const disposition = response.headers.get("content-disposition") ?? "";
      const encoded = /filename\*=UTF-8''([^;]+)/.exec(disposition)?.[1];
      const name = encoded ? decodeURIComponent(encoded) : `${file.name.replace(/\.[^.]+$/, "")} (ABCC tagged)`;
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      const notes = decodeURIComponent(response.headers.get("x-abcc-tag-notes") ?? "");
      setStatus({ tone: "ok", text: `Downloaded a new file, "${name}". Your original "${file.name}" was not changed.${notes ? ` ${notes}` : ""}` });
    } catch {
      setStatus({ tone: "error", text: "Could not reach the ABCC server to tag the file." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-testid="audio-tag-panel" className="mt-4 rounded-xl border border-cyan-100/20 bg-cyan-100/5 p-4 text-sm text-[#e7e3d6]">
      <div className="flex items-center gap-2 text-cyan-100"><Tags className="h-4 w-4" /><h3 className="font-semibold">Tags in “{file.name}”</h3></div>
      <p className="mt-1 text-xs text-[#aaa79d]">
        {imported.tagFormats.length ? <>Tag format: <strong className="text-[#f4dc88]">{imported.tagFormats.join(" + ")}</strong></> : <strong className="text-[#e9a7a7]">No tags found in this file.</strong>}
        {" "}· {imported.container || imported.codec || "audio"}
      </p>
      {imported.warnings.length > 0 && (
        <ul className="mt-2 space-y-1 rounded-lg border border-amber-300/30 bg-amber-300/10 p-2 text-xs text-amber-100">
          {imported.warnings.map((warning) => <li key={warning} className="flex gap-1"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />{warning}</li>)}
        </ul>
      )}
      <div className="mt-3 grid gap-4 md:grid-cols-[160px_1fr]">
        <div>
          <p className="text-xs font-semibold text-[#e6c85f]">Embedded cover</p>
          {embeddedCoverUrl
            ? <img src={embeddedCoverUrl} alt="Cover art embedded in this file" className="mt-1 aspect-square w-40 rounded-lg border border-[#d4af37]/25 object-cover" />
            : <div className="mt-1 grid aspect-square w-40 place-items-center rounded-lg border border-dashed border-[#d4af37]/25 text-center text-xs text-[#aaa79d]"><span><ImageIcon className="mx-auto mb-1 h-5 w-5" />No cover art embedded</span></div>}
          {imported.pictureCount > 1 && <p className="mt-1 text-xs text-[#aaa79d]">{imported.pictureCount} pictures in file</p>}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          {FIELDS.map(({ key, label }) => (
            <div key={key} className="contents">
              <dt className="text-[#aaa79d]">{label}</dt>
              <dd>{imported.tags[key] !== null ? <span className="text-[#f7edd1]">{String(imported.tags[key])}</span> : <span className="italic text-[#8d8a80]">not in file{key === "title" && imported.titleSource === "filename" ? ` — “${imported.title}” comes from the filename, not a tag` : ""}</span>}</dd>
            </div>
          ))}
        </dl>
      </div>
      {!hasAnyTag && <p className="mt-2 text-xs text-[#aaa79d]">Nothing was invented: every field above is empty because the file itself has no tags.</p>}

      <div className="mt-4 border-t border-cyan-100/15 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-[#e6c85f]">Export a tagged copy</p><Button type="button" size="sm" variant="ghost" onClick={fillFromAlbum} className="text-cyan-100 hover:bg-cyan-100/10">Fill album, album artist and track number from this draft</Button></div>
        <p className="mt-1 text-xs text-[#aaa79d]">These fields and the cover are written into a new file you download. Leave a field empty to remove that tag. Other tags already in the file are kept.</p>
        <div className="mt-3 grid gap-2 md:grid-cols-3">
          {FIELDS.map(({ key, label, numeric }) => (
            <label key={key} className={`text-xs text-[#c7c5bb] ${key === "comment" ? "md:col-span-3" : ""}`}>{label}
              <Input aria-label={`Export ${label}`} inputMode={numeric ? "numeric" : undefined} value={draft[key]} onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))} className="mt-1 border-[#d4af37]/20 bg-black/25 text-[#f7edd1]" />
            </label>
          ))}
        </div>
        <fieldset className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#c7c5bb]">
          <legend className="mb-1 text-[#aaa79d]">Cover art in the new file</legend>
          <label><input type="radio" name="abcc-cover-mode" checked={coverMode === "keep"} onChange={() => setCoverMode("keep")} className="mr-1" />{imported.cover ? "Keep embedded cover" : "No cover (file has none)"}</label>
          <label><input type="radio" name="abcc-cover-mode" checked={coverMode === "replace"} onChange={() => setCoverMode("replace")} className="mr-1" />Use a new image</label>
          {imported.cover && <label><input type="radio" name="abcc-cover-mode" checked={coverMode === "remove"} onChange={() => setCoverMode("remove")} className="mr-1" />Remove cover</label>}
          {coverMode === "replace" && <input type="file" accept="image/jpeg,image/png" aria-label="New cover image" onChange={(event) => setNewCover(event.target.files?.[0] ?? null)} className="text-xs" />}
          {newCoverUrl && coverMode === "replace" && <img src={newCoverUrl} alt="New cover preview" className="h-12 w-12 rounded border border-[#d4af37]/25 object-cover" />}
        </fieldset>
        <Button type="button" onClick={exportTagged} disabled={busy} className="mt-3 bg-[#d4af37] text-[#11110b] hover:bg-[#eed071]"><Download className="mr-2 h-4 w-4" />{busy ? "Writing tags…" : "Download tagged copy"}</Button>
        <p className="mt-1 text-xs text-[#aaa79d]">MP3 → ID3v2.4 · FLAC/OGG/Opus → Vorbis comments · M4A/AAC → iTunes atoms · WAV → RIFF INFO + ID3 chunk. Your original file is never overwritten.</p>
        {status && <p role="status" className={`mt-2 text-xs ${status.tone === "ok" ? "text-emerald-200" : "text-[#e9a7a7]"}`}>{status.text}</p>}
      </div>
    </div>
  );
}
