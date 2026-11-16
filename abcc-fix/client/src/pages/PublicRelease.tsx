import { Disc3, ExternalLink, Music2, Share2 } from "lucide-react";
import { useRoute } from "wouter";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { safeMediaUrl } from "@shared/releaseManifest";
import { getHostedReleaseVisual } from "@/lib/releasePresentation";
import { getWebShareTargets } from "@/lib/shareTargets";

type ReleaseTrack = {
  number: number;
  title: string;
  audioUrl?: string | null;
  filmClipUrl?: string | null;
  lyrics?: string | null;
  notes?: string | null;
};

type ReleaseManifest = {
  artist?: { name?: string | null; links?: Array<{ label?: string; url?: string }>; supportUrl?: string | null };
  album?: { title?: string; description?: string | null; artworkUrl?: string | null; socialMediaText?: string | null; presentation?: { background?: string; foreground?: string; accent?: string; geometryAssetUrl?: string | null; glowIntensity?: number; layoutTemplate?: string; artworkPositionX?: number; artworkPositionY?: number; textAlignment?: string; textOffsetX?: number; textOffsetY?: number } };
  tracks?: ReleaseTrack[];
  attribution?: { required?: boolean; label?: string };
};

function getReleaseManifest(value: unknown): ReleaseManifest {
  return value && typeof value === "object" ? (value as ReleaseManifest) : {};
}

export default function PublicRelease() {
  const [, params] = useRoute("/r/:slug");
  const slug = params?.slug ?? "";
  const release = trpc.releases.publicBySlug.useQuery({ slug }, { enabled: Boolean(slug), retry: false });
  const experience = trpc.control.publicExperience.useQuery();
  const recordEvent = trpc.releases.recordShareEvent.useMutation();
  const referralCode = typeof window === "undefined" ? undefined : new URLSearchParams(window.location.search).get("via") ?? undefined;
  const shareUrl = typeof window === "undefined" ? `/r/${slug}` : `${window.location.origin}/r/${slug}?via=${encodeURIComponent(slug)}`;
  const [interference, setInterference] = useState(false);

  const signalInterference = () => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    setInterference(true);
    window.setTimeout(() => setInterference(false), 520);
  };

  useEffect(() => {
    if (!release.data || !slug || experience.isLoading) return;
    if (referralCode) {
      try { sessionStorage.setItem("abcc-referral-release", referralCode); } catch {}
    }
    if (experience.data?.featureFlags.referralTracking !== false) recordEvent.mutate({ slug, eventType: "opened", referralCode });
  // This records one listener-open event for the route lifecycle; mutations do not need to re-trigger it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [experience.isLoading, experience.data?.featureFlags.referralTracking, release.data?.slug, slug]);

  const share = async () => {
    const url = shareUrl;
    const title = release.data ? getReleaseManifest(release.data.manifest).album?.title ?? "ABCC release" : "ABCC release";
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        if (experience.data?.featureFlags.referralTracking !== false) recordEvent.mutate({ slug, eventType: "native_share", channel: "native", referralCode: slug });
      }
      else {
        await navigator.clipboard.writeText(url);
        if (experience.data?.featureFlags.referralTracking !== false) recordEvent.mutate({ slug, eventType: "copied_link", channel: "clipboard", referralCode: slug });
        window.alert("Release link copied.");
      }
    } catch {
      // A cancelled share sheet is not an error that needs to interrupt listening.
    }
  };

  if (release.isLoading) return <main className="grid min-h-screen place-items-center bg-[#050807] text-[#e2bd51]">Opening release…</main>;

  if (release.isError || !release.data) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#050807] p-6 text-center text-[#f6efdb]">
        <section className="max-w-md rounded-3xl border border-[#d4af37]/30 bg-[#09110f] p-8">
          <Disc3 className="mx-auto h-10 w-10 text-[#d4af37]" />
          <h1 className="mt-4 text-2xl font-semibold">This release is not available.</h1>
          <p className="mt-3 text-sm leading-6 text-[#bdbab1]">The link may be incomplete, or the creator may have published a different edition.</p>
          <Button asChild className="mt-6 bg-[#d4af37] text-[#17130b] hover:bg-[#eed272]"><a href="/abcc">Build your own album</a></Button>
        </section>
      </main>
    );
  }

  const manifest = getReleaseManifest(release.data.manifest);
  const album = manifest.album ?? {};
  const tracks = manifest.tracks ?? [];
  const presentation = album.presentation ?? {};
  const visual = getHostedReleaseVisual(presentation);
  const shareTargets = getWebShareTargets({
    url: shareUrl,
    title: `${manifest.artist?.name ?? "Independent creator"} — ${album.title ?? "ABCC release"}`,
    text: `Listen to ${manifest.artist?.name ?? "an independent creator"} — ${album.title ?? "this ABCC release"}.`,
    imageUrl: album.artworkUrl,
  });
  const showFilmLinks = experience.data?.featureFlags.filmLinks !== false;
  const buildInvitation = experience.data?.publicExperience.primaryCta?.trim() || "Build your own album";
  const showAttribution = manifest.attribution?.required !== false;
  const attributionLabel = manifest.attribution?.label || "Built with Album Builder Cypher Codex (ABCC)";
  const supportUrl = typeof manifest.artist?.supportUrl === "string" && /^https:\/\//i.test(manifest.artist.supportUrl) ? manifest.artist.supportUrl : null;
  const artistLinks = (manifest.artist?.links ?? []).flatMap((link) => link.label && link.url && /^https:\/\//i.test(link.url) ? [{ label: link.label, url: link.url }] : []).slice(0, 8);
  const trackWebShare = (channel: string) => {
    if (experience.data?.featureFlags.referralTracking !== false) recordEvent.mutate({ slug, eventType: "web_share", channel, referralCode: slug });
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050807] pb-28 text-[#f6efdb]" style={visual.pageStyle} data-abcc-interference={interference ? "active" : "idle"} onContextMenu={signalInterference} onDragStart={signalInterference}>
      <span aria-hidden className="abcc-interference pointer-events-none fixed inset-0 z-40" />
      <header className="sticky top-0 z-20 border-b border-[#d4af37]/20 bg-[#050807]/90 px-4 py-3 backdrop-blur sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <a href="/abcc" className="flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-[#e2bd51]"><img src="/manus-storage/abcc-app-icon_cdd80ab4.png" alt="" className="h-5 w-5 rounded-md border border-[#d4af37]/45" /> ABCC</a>
          <div className="flex items-center gap-2"><details className="relative"><summary className="cursor-pointer rounded-md border border-cyan-100/25 px-3 py-2 text-xs text-cyan-50 marker:content-none">Share to…</summary><div className="absolute right-0 top-11 z-40 grid w-40 gap-1 rounded-xl border border-cyan-100/20 bg-[#07100d] p-2 shadow-2xl">{shareTargets.map((target) => <a key={target.label} href={target.href} onClick={() => trackWebShare(target.label.toLowerCase())} target="_blank" rel="noreferrer" className="rounded-lg px-3 py-2 text-sm text-[#e8e2cf] hover:bg-cyan-100/10">{target.label}</a>)}</div></details><Button onClick={share} variant="outline" className="border-cyan-100/25 text-cyan-50 hover:bg-cyan-300/10"><Share2 className="mr-2 h-4 w-4" />Share</Button></div>
        </div>
      </header>

      <section className={`mx-auto grid max-w-5xl gap-8 px-5 py-10 sm:px-8 md:py-16 ${visual.sectionClass}`}>
        <div className={`relative overflow-hidden rounded-[2rem] border border-[#d4af37]/40 bg-[radial-gradient(circle_at_50%_35%,rgba(27,117,138,0.32),transparent_35%),linear-gradient(145deg,#111913,#050807)] p-6 shadow-[0_0_80px_rgba(28,173,210,0.08)] ${visual.artClass}`} style={visual.heroStyle}>
          {safeMediaUrl(album.artworkUrl) ? <img src={safeMediaUrl(album.artworkUrl)!} alt={`${album.title ?? "Album"} artwork`} style={visual.artworkStyle} className="aspect-square w-full rounded-2xl object-cover" /> : <div className="grid aspect-square place-items-center rounded-2xl border border-[#d4af37]/30"><Disc3 className="h-24 w-24 text-[#d4af37]" /></div>}
          <div className="pointer-events-none absolute inset-6 rounded-2xl border border-cyan-200/10" />
        </div>

        <div className={`min-w-0 self-center transition-transform ${visual.copyClass} ${visual.textAlignmentClass}`} style={visual.textStyle}>
          <p className="text-xs font-semibold tracking-[0.26em] text-cyan-100/75">OFFICIAL ABCC EDITION · VERSION {release.data.version}</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-[#fff1be] sm:text-6xl" style={visual.headingStyle}>{album.title ?? "Untitled release"}</h1>
          <p className="mt-3 text-lg text-[#e2bd51]">{manifest.artist?.name ?? "Independent creator"}</p>
          {supportUrl && <a href={supportUrl} target="_blank" rel="noreferrer noopener" className="mt-4 inline-flex rounded-full bg-[#d4af37] px-4 py-2 text-sm font-semibold text-black hover:bg-[#e2bd51]">Support the artist</a>}
          {artistLinks.length > 0 && <nav className="mt-4 flex flex-wrap gap-2" aria-label="Creator links">{artistLinks.map((link) => <a key={`${link.label}-${link.url}`} href={link.url} target="_blank" rel="noreferrer" className="rounded-full border border-cyan-100/25 px-3 py-1.5 text-xs text-cyan-50 hover:bg-cyan-100/10">{link.label}</a>)}</nav>}
          {album.description && <p className="mt-6 max-w-2xl whitespace-pre-wrap leading-7 text-[#c8c5bb]">{album.description}</p>}
          <details className="mt-6 rounded-lg border border-cyan-100/15 bg-black/15 p-3 text-left text-xs text-[#b9bab2]"><summary className="cursor-pointer font-semibold tracking-[0.12em] text-cyan-100">VERIFY THIS OFFICIAL EDITION</summary><p className="mt-3 leading-5">Manifest SHA-256: <code className="break-all text-[#f1d67d]">{release.data.manifestHash ?? "record unavailable"}</code></p><p className="mt-2 leading-5">This value checks whether an edition manifest matches the official published record. It does not prevent copying, prove authorship by itself, or function as DRM.</p></details>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-10 sm:px-8">
        <div className="rounded-3xl border border-[#d4af37]/20 bg-[#0a100f] p-4 sm:p-6">
          <div className="mb-5 flex items-center gap-2 text-sm font-semibold tracking-[0.18em] text-[#e2bd51]"><Music2 className="h-4 w-4" />TRACK LIST</div>
          <div className="divide-y divide-[#d4af37]/10">
            {tracks.length ? tracks.map((track) => (
              <article key={`${track.number}-${track.title}`} className="py-5 first:pt-0">
                <div className="flex gap-4"><span className="pt-1 text-sm tabular-nums text-cyan-100/60">{String(track.number).padStart(2, "0")}</span><div className="min-w-0 flex-1"><h2 className="font-medium text-[#f8efcf]">{track.title}</h2>{track.notes && <p className="mt-1 text-sm text-[#aaa89f]">{track.notes}</p>}{safeMediaUrl(track.audioUrl) && <audio className="mt-3 w-full accent-[#d4af37]" controls preload="metadata" src={safeMediaUrl(track.audioUrl)!}>Your browser cannot play this track.</audio>}{showFilmLinks && safeMediaUrl(track.filmClipUrl) && <a className="mt-3 inline-flex items-center gap-2 text-sm text-cyan-100 underline-offset-4 hover:underline" href={safeMediaUrl(track.filmClipUrl)!} target="_blank" rel="noreferrer">Watch accompanying film <ExternalLink className="h-3.5 w-3.5" /></a>}{track.lyrics && <details className="mt-3 text-sm text-[#c8c5bb]"><summary className="cursor-pointer text-[#e2bd51]">Lyrics</summary><p className="mt-3 whitespace-pre-wrap leading-6">{track.lyrics}</p></details>}</div></div>
              </article>
            )) : <p className="py-5 text-sm text-[#aaa89f]">This edition has no public tracks yet.</p>}
          </div>
        </div>
      </section>

      {showAttribution && <p className="mx-auto max-w-5xl px-5 pb-24 text-center text-xs tracking-[0.14em] text-cyan-100/55 sm:px-8">{attributionLabel}</p>}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#d4af37]/25 bg-[#07100d]/95 p-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl gap-3"><Button onClick={share} variant="outline" className="flex-1 border-cyan-100/25 text-cyan-50 hover:bg-cyan-300/10"><Share2 className="mr-2 h-4 w-4" />Share album</Button><Button asChild className="flex-1 bg-[#d4af37] font-bold text-[#17130b] hover:bg-[#eed272]"><a href="/abcc">{buildInvitation}</a></Button></div>
      </div>
    </main>
  );
}
