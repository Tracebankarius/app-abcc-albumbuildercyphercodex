import { useEffect, useMemo, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { ArrowLeft, Download, Eye, FileText, Music2, Plus, Save, Share2, Sparkles, Upload, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { inspectAudioFile, type ImportedAudioMetadata } from "@/lib/audioMetadata";
import { AudioTagPanel } from "@/components/AudioTagPanel";
import { ABCC_GEOMETRY_ASSETS, geometryAssetFor } from "@/lib/geometryAssets";
import { ABCC_LAYOUT_TEMPLATES } from "@shared/layoutTemplates";

const emptyMetadata = JSON.stringify({ genre: "", year: "", credits: "", links: [] }, null, 2);
const emptyPresentation = JSON.stringify({ background: "#050807", foreground: "#f7edd1", accent: "#d4af37", glowIntensity: 35, geometryPattern: "flower-of-life", geometryAssetUrl: "/manus-storage/sacred_geometry_flower_of_life_7dae3c71.png" }, null, 2);
const fontChoices = ["System Sans", "Serif", "Monospace", "Display"];

function downloadText(filename: string, text: string) {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob([text], { type: "text/html;charset=utf-8" }));
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(anchor.href);
}

function readFileAsBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("File could not be read."));
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1] ?? "");
    reader.readAsDataURL(file);
  });
}

export default function AlbumStudio() {
  const [, params] = useRoute("/studio/:albumId");
  const albumId = Number(params?.albumId);
  const [, setLocation] = useLocation();
  const { isAuthenticated, loading } = useAuth();
  const utils = trpc.useUtils();
  const draft = trpc.albums.getDraft.useQuery({ albumId }, { enabled: isAuthenticated && Number.isInteger(albumId) && albumId > 0 });
  const releaseAnalytics = trpc.releases.analytics.useQuery({ albumId }, { enabled: isAuthenticated && Number.isInteger(albumId) && albumId > 0 });
  const publishedReleases = trpc.releases.listForAlbum.useQuery({ albumId }, { enabled: isAuthenticated && Number.isInteger(albumId) && albumId > 0 });
  const portableZipStatus = trpc.releases.portableZipStatus.useQuery(undefined, { enabled: isAuthenticated });
  const experience = trpc.control.publicExperience.useQuery();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [artworkUrl, setArtworkUrl] = useState("");
  const [metadataJson, setMetadataJson] = useState(emptyMetadata);
  const [presentationJson, setPresentationJson] = useState(emptyPresentation);
  const [trackTitle, setTrackTitle] = useState("");
  const [trackAudioUrl, setTrackAudioUrl] = useState("");
  const [trackLyrics, setTrackLyrics] = useState("");
  const [trackMetadataJson, setTrackMetadataJson] = useState("{}");
  const [trackDurationSeconds, setTrackDurationSeconds] = useState<number | undefined>();
  const [inspectedAudio, setInspectedAudio] = useState<{ file: File; imported: ImportedAudioMetadata } | null>(null);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!draft.data) return;
    const configuredGeometry = experience.data?.publicExperience.defaultGeometry ?? "flower-of-life";
    const geometry = geometryAssetFor(configuredGeometry) ?? geometryAssetFor("flower-of-life");
    const configuredPresentation = JSON.stringify({ background: "#050807", foreground: "#f7edd1", accent: "#d4af37", glowIntensity: 35, geometryPattern: geometry?.id ?? "flower-of-life", geometryAssetUrl: geometry?.url ?? null }, null, 2);
    setTitle(draft.data.album.title);
    setDescription(draft.data.album.description ?? "");
    setArtworkUrl(draft.data.album.artworkUrl ?? "");
    setMetadataJson(draft.data.album.metadataJson ?? emptyMetadata);
    setPresentationJson(draft.data.album.presentationJson ?? configuredPresentation);
  }, [draft.data, experience.data?.publicExperience.defaultGeometry]);

  const saveDraft = trpc.albums.updateDraft.useMutation({
    onSuccess: async () => {
      await utils.albums.getDraft.invalidate({ albumId });
      setMessage("Draft saved. A published edition is not changed until you publish a new version.");
    },
  });
  const createTrack = trpc.albums.createTrack.useMutation({
    onSuccess: async () => {
      setTrackTitle(""); setTrackAudioUrl(""); setTrackLyrics("");
      await utils.albums.getDraft.invalidate({ albumId });
      setMessage("Track added to this editable draft.");
    },
  });
  const updateTrack = trpc.albums.updateTrack.useMutation({ onSuccess: () => utils.albums.getDraft.invalidate({ albumId }) });
  const removeTrack = trpc.albums.deleteTrack.useMutation({ onSuccess: () => utils.albums.getDraft.invalidate({ albumId }) });
  const publish = trpc.releases.publish.useMutation({
    onSuccess: (release) => {
      setPublishedSlug(release.slug);
      void utils.releases.listForAlbum.invalidate({ albumId });
      setMessage(`Published official edition v${release.version}. It will never overwrite your prior editions.`);
    },
  });
  const standalone = trpc.releases.standaloneHtml.useMutation({
    onSuccess: (result) => {
      downloadText(result.filename, result.html);
      setMessage("Standalone listener page downloaded. Use the ZIP action for the immutable listener, manifest, and eligible trusted media package.");
    },
    onError: (error) => setMessage(error.message || "Standalone export is currently disabled by the owner."),
  });
  const uploadMedia = trpc.media.upload.useMutation({
    onSuccess: (asset) => {
      setTrackAudioUrl(asset.url);
      setMessage("Audio stored with this draft. It will be attached when you add the editable track.");
    },
  });
  const uploadArtwork = trpc.media.upload.useMutation({
    onSuccess: (asset) => {
      setArtworkUrl(asset.url);
      setMessage("Artwork stored with this draft. Save the draft to include it in the next edition.");
    },
  });

  const canPublish = useMemo(() => Boolean(draft.data && title.trim()), [draft.data, title]);
  const tracks = draft.data?.tracks ?? [];
  const presentation = useMemo(() => {
    const defaults = { background: "#050807", foreground: "#f7edd1", accent: "#d4af37", glowIntensity: 35, geometryPattern: "flower-of-life", geometryAssetUrl: "/manus-storage/sacred_geometry_flower_of_life_7dae3c71.png", fontFamily: "System Sans" };
    try { return { ...defaults, ...JSON.parse(presentationJson) }; }
    catch { return defaults; }
  }, [presentationJson]);
  const updatePresentation = (patch: Record<string, unknown>) => setPresentationJson(JSON.stringify({ ...presentation, ...patch }, null, 2));
  const socialLinks = useMemo(() => {
    try {
      const metadata = JSON.parse(metadataJson) as { socialLinks?: unknown };
      if (!Array.isArray(metadata.socialLinks)) return [];
      return metadata.socialLinks.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const candidate = item as Record<string, unknown>;
        return typeof candidate.label === "string" && typeof candidate.url === "string" ? [{ label: candidate.label, url: candidate.url }] : [];
      }).slice(0, 8);
    } catch { return []; }
  }, [metadataJson]);
  const updateSocialLinks = (links: Array<{ label: string; url: string }>) => {
    try {
      const metadata = JSON.parse(metadataJson) as Record<string, unknown>;
      setMetadataJson(JSON.stringify({ ...metadata, socialLinks: links }, null, 2));
    } catch { setMessage("Release metadata must be valid JSON before editing creator links."); }
  };
  const supportUrl = useMemo(() => {
    try { const value = (JSON.parse(metadataJson) as { supportUrl?: unknown }).supportUrl; return typeof value === "string" ? value : ""; }
    catch { return ""; }
  }, [metadataJson]);
  const updateSupportUrl = (url: string) => {
    try { setMetadataJson(JSON.stringify({ ...(JSON.parse(metadataJson) as Record<string, unknown>), supportUrl: url }, null, 2)); }
    catch { setMessage("Release metadata must be valid JSON before editing the support link."); }
  };
  const updateTextOffsetFromPointer = (element: HTMLElement, clientX: number, clientY: number) => {
    const rect = element.getBoundingClientRect();
    const textOffsetX = Math.round(Math.max(-30, Math.min(30, ((clientX - rect.left) / rect.width - 0.5) * 60)));
    const textOffsetY = Math.round(Math.max(-30, Math.min(30, ((clientY - rect.top) / rect.height - 0.5) * 60)));
    updatePresentation({ textOffsetX, textOffsetY });
  };
  const showFilmLinks = experience.data?.featureFlags.filmLinks !== false;
  const downloadPortableZip = (slug: string) => {
    if (!portableZipStatus.data?.configured) {
      setMessage(portableZipStatus.data?.detail ?? "Portable ZIP export needs a configured canonical public origin.");
      return;
    }
    window.location.assign(`/api/releases/${albumId}/${encodeURIComponent(slug)}.zip`);
    setMessage("Preparing your portable ZIP. Eligible trusted media is included up to the package limit; untrusted or oversized media remains online and is listed in README.txt.");
  };

  const importTrackMetadata = async (file: File) => {
    try {
      setMessage("Reading embedded metadata locally…");
      const imported = await inspectAudioFile(file);
      setTrackTitle(imported.title);
      setTrackDurationSeconds(imported.durationSeconds ?? undefined);
      setTrackMetadataJson(JSON.stringify(imported.metadata, null, 2));
      setInspectedAudio({ file, imported });
      setMessage(`Read ${imported.tagFormats.length ? imported.tagFormats.join(" + ") : "no"} tags from ${file.name}${imported.titleSource === "filename" ? " — the file has no title tag, so the title below comes from the filename" : ""}. Review or rewrite any field before adding the track.`);
      if (file.size <= 20 * 1024 * 1024 && window.confirm("Store this selected audio with the current draft now? You can still edit its metadata before publishing.")) {
        const base64 = await readFileAsBase64(file);
        uploadMedia.mutate({ albumId, kind: "audio", fileName: file.name, mimeType: file.type || "audio/mpeg", base64 });
      }
    } catch {
      setInspectedAudio(null);
      setTrackTitle((current) => current || file.name.replace(/\.[^.]+$/, ""));
      setTrackMetadataJson(JSON.stringify({ source: "imported-local-file", originalFilename: file.name, mimeType: file.type || null }, null, 2));
      setMessage("The file could not expose embedded tags, but you can enter or rewrite the metadata manually.");
    }
  };

  if (loading || draft.isLoading) return <main className="grid min-h-screen place-items-center bg-[#050807] text-[#e2bd51]">Opening ABCC studio…</main>;
  if (!isAuthenticated || !draft.data) return <main className="grid min-h-screen place-items-center bg-[#050807] p-6 text-center text-[#e2bd51]">This album studio is available only to its owner.</main>;

  const save = () => {
    try { JSON.parse(metadataJson); JSON.parse(presentationJson); }
    catch { setMessage("Metadata and presentation must be valid JSON before saving."); return; }
    saveDraft.mutate({ albumId, title: title.trim(), description: description || null, artworkUrl: artworkUrl || null, metadataJson, presentationJson });
  };

  return <main className="min-h-screen bg-[#050807] px-4 py-6 text-[#f7edd1] sm:px-8 lg:px-12">
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-col gap-4 border-b border-[#d4af37]/20 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div><Button variant="ghost" onClick={() => setLocation("/")} className="-ml-3 text-cyan-100 hover:bg-cyan-200/10"><ArrowLeft className="mr-2 h-4 w-4" /> Library</Button><p className="mt-3 text-xs font-bold tracking-[.2em] text-cyan-100/70">ABCC RELEASE STUDIO</p><h1 className="mt-2 text-3xl font-semibold">Shape the draft. Publish the edition.</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#c7c5bb]">Everything below is editable by you. Publishing creates a dated official edition; it does not overwrite the draft or an earlier release.</p></div>
        <div className="flex flex-wrap gap-2"><Button onClick={save} disabled={saveDraft.isPending} variant="outline" className="border-[#d4af37]/55 text-[#f3dc92]"><Save className="mr-2 h-4 w-4" /> Save draft</Button><Button onClick={() => publish.mutate({ albumId })} disabled={!canPublish || publish.isPending} className="bg-[#d4af37] text-[#11110b] hover:bg-[#eed071]"><Sparkles className="mr-2 h-4 w-4" /> Publish edition</Button></div>
      </header>
      {message && <p className="mt-5 rounded-xl border border-cyan-200/20 bg-cyan-200/5 px-4 py-3 text-sm text-cyan-50">{message}</p>}
      <section className="mt-6"><Card className="border-cyan-100/20 bg-cyan-100/5 p-5 text-card-foreground"><div className="flex items-center gap-2 text-cyan-100"><Wand2 className="h-4 w-4" /><h2 className="font-semibold">Artwork focal point</h2></div><p className="mt-2 text-sm leading-6 text-[#c7c5bb]">Move the framing point for this album’s square cover. It changes only the visible crop position in this draft and any edition you publish; the uploaded artwork file is unchanged.</p><div className="mt-4 grid gap-4 md:grid-cols-2"><label className="text-sm text-[#d7d4ca]">Horizontal focus <span className="float-right text-cyan-100">{Number(presentation.artworkPositionX) || 50}%</span><input type="range" min="0" max="100" value={Number(presentation.artworkPositionX) || 50} onChange={(event) => updatePresentation({ artworkPositionX: Number(event.target.value) })} className="mt-2 w-full accent-cyan-300" /></label><label className="text-sm text-[#d7d4ca]">Vertical focus <span className="float-right text-cyan-100">{Number(presentation.artworkPositionY) || 50}%</span><input type="range" min="0" max="100" value={Number(presentation.artworkPositionY) || 50} onChange={(event) => updatePresentation({ artworkPositionY: Number(event.target.value) })} className="mt-2 w-full accent-cyan-300" /></label></div></Card></section>
      <section className="mt-6"><Card className="border-[#d4af37]/20 bg-[#0b1211]/80 p-5 text-card-foreground"><div className="flex items-center gap-2 text-[#e6c85f]"><FileText className="h-4 w-4" /><h2 className="font-semibold">Drag writing placement</h2></div><p className="mt-2 text-sm leading-6 text-[#c7c5bb]">Drag the writing block within this safe preview to set a bounded relative offset for the title, artist, and description. The same percentage offset is saved in the draft and preserved in hosted and portable editions.</p><div className="mt-4 grid gap-4 md:grid-cols-[1fr_auto]"><div className="relative min-h-48 cursor-grab overflow-hidden rounded-xl border border-cyan-100/20 bg-[radial-gradient(circle_at_50%_38%,rgba(0,210,255,.16),transparent_35%),linear-gradient(145deg,#121b18,#070a09)] p-5 active:cursor-grabbing" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); updateTextOffsetFromPointer(event.currentTarget, event.clientX, event.clientY); }} onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) updateTextOffsetFromPointer(event.currentTarget, event.clientX, event.clientY); }}><div className="absolute inset-0 opacity-30" style={{ backgroundImage: presentation.geometryAssetUrl ? `url(${presentation.geometryAssetUrl})` : undefined, backgroundSize: "cover", backgroundPosition: "center" }} /><div className="relative max-w-md transition-transform" style={{ transform: `translate(${Number(presentation.textOffsetX) || 0}%, ${Number(presentation.textOffsetY) || 0}%)`, textAlign: presentation.textAlignment ?? "left" }}><p className="text-xs font-semibold tracking-[.2em] text-cyan-100/75">{draft.data.artist.name}</p><p className="mt-2 text-2xl font-semibold text-[#f4dc88]">{title || "Album title"}</p><p className="mt-2 text-sm text-[#d7d4ca]">{description || "Album description"}</p></div></div><div className="grid content-start gap-3 sm:grid-cols-2 md:grid-cols-1"><p className="rounded-lg border border-cyan-100/15 bg-black/20 px-3 py-2 text-sm text-cyan-50">Horizontal: {Number(presentation.textOffsetX) || 0}%</p><p className="rounded-lg border border-cyan-100/15 bg-black/20 px-3 py-2 text-sm text-cyan-50">Vertical: {Number(presentation.textOffsetY) || 0}%</p><Button size="sm" variant="outline" className="border-[#d4af37]/35 text-[#f0da91] hover:bg-[#d4af37]/10" onClick={() => updatePresentation({ textOffsetX: 0, textOffsetY: 0 })}>Reset placement</Button></div></div></Card></section>
      <section className="mt-6"><Card className="border-cyan-100/20 bg-cyan-100/5 p-5 text-card-foreground"><div className="flex items-center gap-2 text-cyan-100"><Share2 className="h-4 w-4" /><h2 className="font-semibold">Creator links</h2></div><p className="mt-2 text-sm leading-6 text-[#c7c5bb]">Add up to eight optional artist or project links. Only valid HTTPS links are published into a new official edition; listeners can open them safely in hosted and portable releases.</p><div className="mt-4 space-y-3">{socialLinks.map((link, index) => <div className="grid gap-2 sm:grid-cols-[.7fr_1.2fr_auto]" key={`${index}-${link.label}`}><Input value={link.label} onChange={(event) => updateSocialLinks(socialLinks.map((current, currentIndex) => currentIndex === index ? { ...current, label: event.target.value } : current))} placeholder="Label (e.g. Bandcamp)" className="border-cyan-100/20 bg-black/25 text-[#f7edd1]" /><Input value={link.url} onChange={(event) => updateSocialLinks(socialLinks.map((current, currentIndex) => currentIndex === index ? { ...current, url: event.target.value } : current))} placeholder="https://…" className="border-cyan-100/20 bg-black/25 text-[#f7edd1]" /><Button type="button" variant="ghost" size="sm" onClick={() => updateSocialLinks(socialLinks.filter((_, currentIndex) => currentIndex !== index))} className="text-[#e9a7a7] hover:bg-red-300/10">Remove</Button></div>)}</div>{socialLinks.length < 8 && <Button type="button" variant="outline" size="sm" onClick={() => updateSocialLinks([...socialLinks, { label: "", url: "" }])} className="mt-4 border-cyan-100/25 text-cyan-50 hover:bg-cyan-100/10"><Plus className="mr-2 h-4 w-4" />Add creator link</Button>}<div className="mt-5 border-t border-cyan-100/15 pt-4"><label className="text-sm font-medium text-cyan-50" htmlFor="abcc-support-url">Support / tip link (optional)</label><p className="mt-1 text-xs text-[#c7c5bb]">Your own Stripe Payment Link, Ko-fi or PayPal.me. HTTPS only; shown as a "Support the artist" button. Money goes straight to you.</p><Input id="abcc-support-url" value={supportUrl} onChange={(event) => updateSupportUrl(event.target.value)} placeholder="https://ko-fi.com/…" className="mt-2 border-cyan-100/20 bg-black/25 text-[#f7edd1]" /></div></Card></section>
      <section className="mt-7 grid gap-5 lg:grid-cols-[1fr_.8fr]">
        <Card className="border-[#d4af37]/20 bg-[#0b1211]/80 p-5 text-card-foreground lg:col-span-2"><div className="flex items-center gap-2 text-[#e6c85f]"><FileText className="h-4 w-4" /><h2 className="font-semibold">Release writing placement</h2></div><p className="mt-2 text-sm leading-6 text-[#c7c5bb]">Choose how the edition title, artist, and description align around the cover. This is a stable template placement—not free-form text coordinates—so it carries reliably into hosted and portable editions.</p><div className="mt-4 grid gap-3 sm:grid-cols-3">{([['left', 'Left aligned'], ['center', 'Centered'], ['right', 'Right aligned']] as const).map(([value, label]) => <label key={value} className={`cursor-pointer rounded-xl border p-4 text-sm ${((presentation.textAlignment ?? "left") === value) ? "border-[#d4af37]/70 bg-[#d4af37]/10 text-[#fff1be]" : "border-cyan-100/15 bg-black/20 text-[#c7c5bb] hover:border-cyan-100/40"}`}><input className="sr-only" name="text-alignment" type="radio" value={value} checked={(presentation.textAlignment ?? "left") === value} onChange={() => updatePresentation({ textAlignment: value })} />{label}</label>)}</div></Card>
        <Card className="border-cyan-100/20 bg-cyan-100/5 p-5 text-card-foreground lg:col-span-2"><div className="flex items-center gap-2 text-cyan-100"><Wand2 className="h-4 w-4" /><h2 className="font-semibold">Release layout template</h2></div><p className="mt-2 text-sm leading-6 text-[#c7c5bb]">Choose the structural starting point for this draft. The selected template is saved into the official manifest when you publish, so hosted and portable editions keep the same composition.</p><div className="mt-4 grid gap-3 md:grid-cols-3">{ABCC_LAYOUT_TEMPLATES.map((template) => <label key={template.id} className={`cursor-pointer rounded-xl border p-4 transition-colors ${presentation.layoutTemplate === template.id || (!presentation.layoutTemplate && template.id === "sleeve") ? "border-[#d4af37]/70 bg-[#d4af37]/10" : "border-cyan-100/15 bg-black/20 hover:border-cyan-100/40"}`}><input className="sr-only" type="radio" name="layout-template" value={template.id} checked={(presentation.layoutTemplate ?? "sleeve") === template.id} onChange={() => updatePresentation({ layoutTemplate: template.id })} /><p className="text-sm font-semibold text-[#f7edd1]">{template.label}</p><p className="mt-1 text-xs leading-5 text-[#bdbab0]">{template.description}</p></label>)}</div></Card>
        <Card className="border-[#d4af37]/20 bg-[#0b1211]/80 p-5 text-card-foreground"><div className="flex items-center gap-2 text-[#e6c85f]"><FileText className="h-4 w-4" /><h2 className="font-semibold">Album information</h2></div><label className="mt-5 block text-sm">Album title<Input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 border-[#d4af37]/25 bg-black/30 text-[#f7edd1]" /></label><label className="mt-4 block text-sm">Description<Textarea value={description} onChange={(event) => setDescription(event.target.value)} className="mt-2 min-h-28 border-[#d4af37]/25 bg-black/30 text-[#f7edd1]" /></label><label className="mt-4 block text-sm">Artwork URL<Input value={artworkUrl} onChange={(event) => setArtworkUrl(event.target.value)} placeholder="https://…" className="mt-2 border-[#d4af37]/25 bg-black/30 text-[#f7edd1]" /></label><label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-cyan-100"><Upload className="h-4 w-4" /> Upload artwork<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={async (event) => { const file = event.target.files?.[0]; event.currentTarget.value = ""; if (!file) return; try { setMessage("Storing artwork…"); const base64 = await readFileAsBase64(file); uploadArtwork.mutate({ albumId, kind: "artwork", fileName: file.name, mimeType: file.type, base64 }); } catch (error) { setMessage(error instanceof Error ? error.message : "Artwork could not be prepared for upload."); } }} /></label><p className="mt-1 text-xs text-[#aaa79d]">JPEG, PNG, or WebP up to 20 MB. Save the draft after upload.</p></Card>
        <Card className="border-[#d4af37]/20 bg-[radial-gradient(circle_at_70%_0%,rgba(0,210,255,.14),transparent_45%),#0b1211] p-5 text-card-foreground"><div className="flex items-center gap-2 text-cyan-100"><Wand2 className="h-4 w-4" /><h2 className="font-semibold">Presentation layers</h2></div><p className="mt-3 text-sm leading-6 text-[#c7c5bb]">Every control is stored in the release manifest, so your hosted and portable edition can share the same visual language.</p><div className="mt-4 grid grid-cols-3 gap-3"><label className="text-xs text-[#d7d4ca]">Background<input type="color" value={presentation.background} onChange={(event) => updatePresentation({ background: event.target.value })} className="mt-2 block h-10 w-full cursor-pointer rounded border border-[#d4af37]/25 bg-transparent" /></label><label className="text-xs text-[#d7d4ca]">Writing<input type="color" value={presentation.foreground} onChange={(event) => updatePresentation({ foreground: event.target.value })} className="mt-2 block h-10 w-full cursor-pointer rounded border border-[#d4af37]/25 bg-transparent" /></label><label className="text-xs text-[#d7d4ca]">Accent<input type="color" value={presentation.accent} onChange={(event) => updatePresentation({ accent: event.target.value })} className="mt-2 block h-10 w-full cursor-pointer rounded border border-[#d4af37]/25 bg-transparent" /></label></div><label className="mt-4 block text-sm">Font<select value={presentation.fontFamily} onChange={(event) => updatePresentation({ fontFamily: event.target.value })} className="mt-2 h-10 w-full rounded-md border border-[#d4af37]/25 bg-black/30 px-3 text-[#f7edd1]">{fontChoices.map((font) => <option key={font}>{font}</option>)}</select></label><label className="mt-4 block text-sm">Sacred geometry layer<select value={presentation.geometryPattern} onChange={(event) => { const asset = geometryAssetFor(event.target.value); updatePresentation({ geometryPattern: event.target.value, geometryAssetUrl: asset?.url ?? null }); }} className="mt-2 h-10 w-full rounded-md border border-[#d4af37]/25 bg-black/30 px-3 text-[#f7edd1]"><option value="none">No geometry layer</option>{ABCC_GEOMETRY_ASSETS.map((asset) => <option key={asset.id} value={asset.id}>{asset.label}</option>)}</select></label>{presentation.geometryAssetUrl && <div className="mt-3 overflow-hidden rounded-lg border border-cyan-100/15 bg-black/30"><img src={presentation.geometryAssetUrl} alt={`${presentation.geometryPattern} preview`} className="h-36 w-full object-cover object-center opacity-85" /></div>}<div className="mt-4 rounded-lg border border-cyan-100/15 bg-black/20 p-3"><label className="flex items-center gap-2 text-sm text-cyan-50"><input type="checkbox" checked={Number(presentation.glowIntensity) > 0} onChange={(event) => updatePresentation({ glowIntensity: event.target.checked ? 35 : 0 })} /> Enable blue fibre glow</label><label className="mt-3 block text-xs text-[#d7d4ca]">Glow intensity <span className="float-right text-cyan-100">{Number(presentation.glowIntensity) || 0}%</span><input type="range" min="0" max="100" value={Number(presentation.glowIntensity) || 0} disabled={Number(presentation.glowIntensity) <= 0} onChange={(event) => updatePresentation({ glowIntensity: Number(event.target.value) })} className="mt-2 w-full accent-cyan-300 disabled:opacity-40" /></label></div><label className="mt-4 block text-sm">Release metadata<Textarea value={metadataJson} onChange={(event) => setMetadataJson(event.target.value)} className="mt-2 min-h-32 font-mono text-xs border-cyan-100/20 bg-black/30 text-cyan-50" /></label><details className="mt-4"><summary className="cursor-pointer text-sm text-cyan-100">Advanced manifest JSON</summary><Textarea value={presentationJson} onChange={(event) => setPresentationJson(event.target.value)} className="mt-2 min-h-28 font-mono text-xs border-cyan-100/20 bg-black/30 text-cyan-50" /></details></Card>
      </section>
      <section className="mt-6"><Card className="border-[#d4af37]/20 bg-[#0b1211]/80 p-5 text-card-foreground"><div className="flex items-center justify-between gap-3"><div><div className="flex items-center gap-2 text-[#e6c85f]"><Music2 className="h-4 w-4" /><h2 className="font-semibold">Track list</h2></div><p className="mt-1 text-sm text-[#bdbab0]">{tracks.length} of 21 available positions. A hidden bonus track is a playful display option, not a security control.</p></div></div><div className="mt-5 space-y-3">{tracks.map((track) => <div key={track.id} className="grid gap-2 rounded-xl border border-[#d4af37]/15 p-3 md:grid-cols-[auto_1fr_1fr_auto]"><span className="self-center text-xs font-bold text-[#e6c85f]">{String(track.trackNumber).padStart(2,"0")}</span><Input defaultValue={track.title} onBlur={(event) => event.target.value !== track.title && updateTrack.mutate({ trackId: track.id, title: event.target.value })} className="border-[#d4af37]/20 bg-black/25 text-[#f7edd1]" /><Input defaultValue={track.audioUrl ?? ""} onBlur={(event) => event.target.value !== (track.audioUrl ?? "") && updateTrack.mutate({ trackId: track.id, audioUrl: event.target.value || null })} placeholder="Audio URL" className="border-[#d4af37]/20 bg-black/25 text-[#f7edd1]" /><div className="flex items-center gap-2"><label className="text-xs text-cyan-100"><input type="checkbox" defaultChecked={track.isSecret} onChange={(event) => updateTrack.mutate({ trackId: track.id, isSecret: event.target.checked })} className="mr-1" /> Secret</label><Button size="sm" variant="ghost" onClick={() => removeTrack.mutate({ trackId: track.id })} className="text-[#e9a7a7] hover:bg-red-300/10">Remove</Button></div>{showFilmLinks && <Input defaultValue={track.filmClipUrl ?? ""} onBlur={(event) => event.target.value !== (track.filmClipUrl ?? "") && updateTrack.mutate({ trackId: track.id, filmClipUrl: event.target.value || null })} placeholder="Optional film clip URL" className="border-[#d4af37]/20 bg-black/25 text-[#f7edd1] md:col-start-2 md:col-span-2" />}</div>)}</div>{tracks.length < 21 && <div className="mt-5 border-t border-[#d4af37]/15 pt-5"><label className="flex cursor-pointer items-center gap-2 text-sm text-cyan-100"><Upload className="h-4 w-4" /> Inspect audio file tags & cover<input type="file" accept="audio/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) importTrackMetadata(file); event.currentTarget.value = ""; }} /></label><p className="mt-1 text-xs text-[#aaa79d]">Metadata is read locally first. Selected files up to 20 MB can then be stored with this draft; the storage adapter can be replaced during independent deployment. {showFilmLinks ? "Film clips remain linked by URL in this first storage release." : "The owner has temporarily hidden film-link controls; stored edition data is unchanged."}</p>{inspectedAudio && <AudioTagPanel file={inspectedAudio.file} imported={inspectedAudio.imported} albumDefaults={{ album: title, albumArtist: draft.data.artist.name, trackNumber: tracks.length + 1, trackTotal: Math.max(tracks.length + 1, 1) }} />}<div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr]"><Input value={trackTitle} onChange={(event) => setTrackTitle(event.target.value)} placeholder="Track title" className="border-[#d4af37]/20 bg-black/25 text-[#f7edd1]" /><Input value={trackAudioUrl} onChange={(event) => setTrackAudioUrl(event.target.value)} placeholder="Audio URL (or attach later)" className="border-[#d4af37]/20 bg-black/25 text-[#f7edd1]" /></div><Textarea value={trackMetadataJson} onChange={(event) => setTrackMetadataJson(event.target.value)} className="mt-3 min-h-28 border-[#d4af37]/20 bg-black/25 font-mono text-xs text-[#f7edd1]" placeholder="Detected track metadata" /><Button onClick={() => { try { JSON.parse(trackMetadataJson); } catch { setMessage("Track metadata must be valid JSON before adding the track."); return; } if (trackTitle.trim()) createTrack.mutate({ albumId, title: trackTitle.trim(), trackNumber: tracks.length + 1, audioUrl: trackAudioUrl || undefined, lyrics: trackLyrics || undefined, durationSeconds: trackDurationSeconds, metadataJson: trackMetadataJson }); }} disabled={!trackTitle.trim() || createTrack.isPending} className="mt-3 bg-[#d4af37] text-[#11110b] hover:bg-[#eed071]"><Plus className="mr-2 h-4 w-4" /> Add track to draft</Button></div>}</Card></section>
      <section className="mt-6"><Card className="border-cyan-100/20 bg-cyan-100/5 p-5 text-card-foreground"><p className="text-xs font-bold tracking-[.16em] text-cyan-100">RELEASE REACH</p><p className="mt-2 text-sm leading-6 text-[#c7c5bb]">Counts record release interactions, not listener identities. Referral reward rules are intentionally not promised here until you set them.</p><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{(releaseAnalytics.data ?? []).map((item) => <div key={item.slug} className="rounded-xl border border-cyan-100/15 bg-black/20 p-3"><p className="truncate text-xs text-[#e6c85f]">v{item.version} · {item.slug}</p><p className="mt-2 text-2xl font-semibold text-[#f7edd1]">{item.opens}</p><p className="text-xs text-[#aaa79d]">opens</p><p className="mt-2 text-xs text-cyan-100">{item.nativeShares + item.webShares + item.copiedLinks} sharing actions</p></div>)}{!releaseAnalytics.isLoading && !(releaseAnalytics.data?.length) && <p className="text-sm text-[#aaa79d]">Publish an edition to see its share activity here.</p>}</div></Card></section>
      {(publishedReleases.data?.length || publishedSlug) && <section className="mt-6 rounded-2xl border border-cyan-100/20 bg-cyan-100/5 p-5"><p className="text-xs font-bold tracking-[.15em] text-cyan-100">OFFICIAL EDITIONS</p><p className="mt-2 text-sm text-[#d6d3ca]">Each edition is a fixed public record. The ZIP keeps the official listener, manifest, and eligible trusted media together; it is not DRM.</p><div className="mt-4 space-y-3">{(publishedReleases.data?.filter((release) => release.status === "published") ?? (publishedSlug ? [{ slug: publishedSlug, version: 0 }] : [])).map((release) => <div className="flex flex-col gap-3 rounded-xl border border-cyan-100/15 bg-black/20 p-3 sm:flex-row sm:items-center sm:justify-between" key={release.slug}><div><p className="text-sm font-semibold text-[#f7edd1]">Edition {release.version || "new"}</p><p className="mt-1 text-xs text-[#aaa79d]"><code>/r/{release.slug}</code></p></div><div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => setLocation(`/r/${release.slug}`)} variant="outline" className="border-cyan-100/30 text-cyan-100"><Eye className="mr-2 h-4 w-4" /> Open</Button>{portableZipStatus.data?.available !== false && <><Button size="sm" onClick={() => standalone.mutate({ albumId, slug: release.slug })} disabled={standalone.isPending} className="bg-[#d4af37] text-[#11110b] hover:bg-[#eed071]"><Download className="mr-2 h-4 w-4" /> HTML</Button><Button size="sm" onClick={() => downloadPortableZip(release.slug)} disabled={!portableZipStatus.data?.configured} variant="outline" className="border-[#d4af37]/45 text-[#f3dc92] hover:bg-[#d4af37]/10"><Download className="mr-2 h-4 w-4" /> ZIP</Button></>}</div></div>)}</div>{!portableZipStatus.data?.configured && <p className="mt-3 text-xs leading-5 text-[#e6c85f]">{portableZipStatus.data?.detail ?? "Checking portable ZIP configuration…"}</p>}</section>}
    </div>
  </main>;
}
