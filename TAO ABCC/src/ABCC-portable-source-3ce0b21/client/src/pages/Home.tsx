import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ABCC } from "@/lib/abcc";
import { trpc } from "@/lib/trpc";
import { RenewalNotice } from "@/components/RenewalNotice";
import { ChevronDown, Copy, Disc3, ExternalLink, FolderOpen, Pencil, Plus, Settings2, Share2, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";

type LibraryAlbum = { id: number; title: string; description?: string | null };

function AlbumLibraryRow({ album, onRename }: { album: LibraryAlbum; onRename: (album: LibraryAlbum) => void }) {
  const [, setLocation] = useLocation();
  const releases = trpc.releases.listForAlbum.useQuery({ albumId: album.id });
  const published = releases.data?.filter((release) => release.status === "published").at(-1);
  const copyRelease = async () => {
    if (!published) return;
    const url = `${window.location.origin}/r/${published.slug}`;
    try { await navigator.clipboard.writeText(url); }
    catch { window.prompt("Copy this ABCC release link", url); }
  };
  return <div className="flex w-full flex-col gap-2 rounded-md py-2 text-left text-sm text-[#bdbab0] sm:flex-row sm:items-center">
    <button onClick={() => setLocation(`/studio/${album.id}`)} className="flex min-w-0 flex-1 items-center gap-2 rounded-md py-1 text-left transition-colors hover:bg-cyan-100/5 hover:text-[#f3e4b0]"><Disc3 className="h-3.5 w-3.5 shrink-0 text-cyan-200/75" /><span className="truncate">{album.title}</span></button>
    <div className="flex flex-wrap gap-1"><Button size="sm" variant="ghost" onClick={() => setLocation(`/studio/${album.id}`)} className="h-7 px-2 text-xs text-cyan-100 hover:bg-cyan-100/10"><Pencil className="mr-1 h-3.5 w-3.5" /> Manage</Button><Button size="sm" variant="ghost" onClick={() => onRename(album)} className="h-7 px-2 text-xs text-[#e8d69b] hover:bg-[#d4af37]/10">Rename</Button>{published && <><Button size="sm" variant="ghost" onClick={() => setLocation(`/r/${published.slug}`)} className="h-7 px-2 text-xs text-cyan-100 hover:bg-cyan-100/10"><ExternalLink className="mr-1 h-3.5 w-3.5" /> View</Button><Button size="sm" variant="ghost" onClick={copyRelease} className="h-7 px-2 text-xs text-cyan-100 hover:bg-cyan-100/10"><Copy className="mr-1 h-3.5 w-3.5" /> Share</Button></>}</div>
  </div>;
}

export default function Home() {
  const { user, loading, isAuthenticated } = useAuth();
  const [expandedArtist, setExpandedArtist] = useState<number | null>(null);
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();

  const access = trpc.access.current.useQuery(undefined, { enabled: isAuthenticated });
  const { data: artists = [], isLoading: artistsLoading } = trpc.albums.getArtists.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const { data: albums = [] } = trpc.albums.getAlbumsByArtist.useQuery(
    { artistId: expandedArtist ?? 0 },
    { enabled: expandedArtist !== null }
  );

  const createArtist = trpc.albums.createArtist.useMutation({
    onSuccess: () => utils.albums.getArtists.invalidate(),
  });
  const createAlbum = trpc.albums.createAlbum.useMutation({
    onSuccess: () => utils.albums.getAlbumsByArtist.invalidate(),
  });
  const renameAlbum = trpc.albums.updateDraft.useMutation({
    onSuccess: () => utils.albums.getAlbumsByArtist.invalidate(),
  });

  const activePlan = access.data ? ABCC.plans[access.data.plan] : ABCC.plans.free;

  useEffect(() => {
    if (!loading && !isAuthenticated) setLocation("/abcc");
  }, [isAuthenticated, loading, setLocation]);

  const handleCreateArtist = () => {
    const name = window.prompt("Artist name");
    if (name?.trim()) createArtist.mutate({ name: name.trim() });
  };

  const handleCreateAlbum = () => {
    if (expandedArtist === null) {
      window.alert("Choose an artist from your library before creating an album.");
      return;
    }
    const title = window.prompt("Album title");
    if (title?.trim()) createAlbum.mutate({ artistId: expandedArtist, title: title.trim() });
  };
  const handleRenameAlbum = (album: LibraryAlbum) => {
    const title = window.prompt("Album title", album.title);
    if (title?.trim() && title.trim() !== album.title) renameAlbum.mutate({ albumId: album.id, title: title.trim() });
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#050807] text-[#e3be54]">Loading ABCC…</div>;
  }

  if (!isAuthenticated) {
    return <div className="flex min-h-screen items-center justify-center bg-[#050807] text-[#e3be54]">Opening ABCC…</div>;
  }

  return (
    <div className="min-h-screen bg-[#050807] text-[#f6efdb] lg:flex">
      <aside className="border-b border-[#d4af37]/20 bg-[#080d0d] lg:min-h-screen lg:w-80 lg:border-b-0 lg:border-r">
        <div className="border-b border-[#d4af37]/20 p-5">
          <button onClick={() => setLocation("/library")} className="flex items-center gap-3 text-left">
            <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-[#d4af37]/60 bg-cyan-300/5 shadow-[0_0_20px_rgba(25,205,241,0.16)]">
              <img src="/manus-storage/abcc-app-icon_cdd80ab4.png" alt="" className="h-full w-full object-cover" />
            </span>
            <span>
              <span className="block text-xs font-semibold tracking-[0.28em] text-cyan-100/80">ABCC</span>
              <span className="block text-[10px] tracking-[0.13em] text-[#e9d9a5]/70">ALBUM BUILDER CYPHER CODEX</span>
            </span>
          </button>
          <p className="mt-5 text-sm leading-6 text-[#c7c5bb]/75">{ABCC.tagline}</p>
          <Button onClick={handleCreateArtist} className="mt-5 w-full bg-[#d4af37] text-[#11110b] hover:bg-[#eed071]">
            <Plus className="mr-2 h-4 w-4" /> Add artist
          </Button>
        </div>

        <div className="p-4">
          <div className="mb-3 flex items-center justify-between px-1">
            <p className="text-xs font-semibold tracking-[0.17em] text-cyan-100/65">ARTIST LIBRARY</p>
            <span className="text-xs text-[#d9c478]/80">{artists.length}</span>
          </div>
          <div className="space-y-2">
            {artistsLoading ? (
              <p className="px-2 py-3 text-sm text-[#b7b4ab]/70">Loading library…</p>
            ) : artists.length ? (
              artists.map((artist) => (
                <div key={artist.id} className="rounded-xl border border-[#d4af37]/15 bg-black/20">
                  <button
                    onClick={() => setExpandedArtist(expandedArtist === artist.id ? null : artist.id)}
                    className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-cyan-300/5"
                  >
                    <ChevronDown className={`h-4 w-4 text-[#e5c35d] transition-transform ${expandedArtist === artist.id ? "rotate-180" : ""}`} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#eee4c4]">{artist.name}</span>
                  </button>
                  {expandedArtist === artist.id && (
                    <div className="border-t border-[#d4af37]/10 px-3 py-2">
                      {albums.length ? albums.map((album) => <AlbumLibraryRow key={album.id} album={album} onRename={handleRenameAlbum} />) : <p className="py-2 text-xs text-[#9e9b91]">No albums in this artist library yet.</p>}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-[#d4af37]/20 p-4 text-sm leading-6 text-[#aaa79d]">Add your first artist to begin building a release.</div>
            )}
          </div>
        </div>
      </aside>

      <main className="relative flex-1 overflow-hidden p-5 sm:p-8 lg:p-12">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_0%,rgba(0,186,224,0.11),transparent_28%),radial-gradient(circle_at_25%_18%,rgba(212,175,55,0.12),transparent_26%)]" />
        <div className="relative mx-auto max-w-6xl">
          <header className="flex flex-col gap-5 border-b border-[#d4af37]/20 pb-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold tracking-[0.25em] text-cyan-100/75">YOUR RELEASE WORKSPACE</p>
              <h1 className="mt-3 text-4xl font-semibold tracking-[-0.035em] text-[#f7edd1]">Welcome, {user?.name || "Creator"}.</h1>
              <p className="mt-2 text-[#c9c6bb]/80">Create a release, shape the details, and share it freely.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {user?.role === "admin" && <Button onClick={() => setLocation("/control")} variant="outline" className="border-cyan-100/35 bg-black/20 text-cyan-100 hover:bg-cyan-100/10"><Settings2 className="mr-2 h-4 w-4" /> Control Centre</Button>}
              <Button onClick={() => setLocation("/subscription")} variant="outline" className="border-[#d4af37]/45 bg-black/20 text-[#edda93] hover:bg-[#d4af37]/10">
                Manage plan
              </Button>
            </div>
          </header>

          <section className="mt-8 grid gap-4 md:grid-cols-3">
            <Card className="border-[#d4af37]/20 bg-[#0b1211]/80 p-5 text-card-foreground">
              <p className="text-xs font-semibold tracking-[0.18em] text-cyan-100/60">CURRENT ACCESS</p>
              <p className="mt-3 text-2xl font-semibold text-[#ead07a]">{activePlan.name}</p>
              <p className="mt-1 text-sm text-[#bdbab0]">{activePlan.allowanceLabel}</p>
            </Card>
            <Card className="border-[#d4af37]/20 bg-[#0b1211]/80 p-5 text-card-foreground">
              <p className="text-xs font-semibold tracking-[0.18em] text-cyan-100/60">ARTISTS</p>
              <p className="mt-3 text-2xl font-semibold text-[#ead07a]">{artists.length}</p>
              <p className="mt-1 text-sm text-[#bdbab0]">Your private artist library</p>
            </Card>
            <Card className="border-[#d4af37]/20 bg-[#0b1211]/80 p-5 text-card-foreground">
              <p className="text-xs font-semibold tracking-[0.18em] text-cyan-100/60">RELEASE PRINCIPLE</p>
              <p className="mt-3 text-2xl font-semibold text-[#ead07a]">Share freely</p>
              <p className="mt-1 text-sm text-[#bdbab0]">Each listener can begin their own build.</p>
            </Card>
          </section>

          <section className="mt-8 grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
            <Card className="border-[#d4af37]/25 bg-[linear-gradient(135deg,rgba(212,175,55,0.10),rgba(0,194,232,0.04)_55%,rgba(0,0,0,0.2))] p-7 text-card-foreground">
              <Sparkles className="h-6 w-6 text-cyan-200" />
              <h2 className="mt-5 text-2xl font-semibold text-[#f5e8b9]">Start a new album object.</h2>
              <p className="mt-3 max-w-xl leading-7 text-[#c7c5bb]">Choose an artist, create the album shell, then continue into the release studio as we complete the next ABCC build phase.</p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Button onClick={handleCreateAlbum} className="bg-[#d4af37] text-[#11110b] hover:bg-[#eed071]"><Plus className="mr-2 h-4 w-4" /> Create album</Button>
                <Button onClick={() => setLocation("/abcc")} variant="outline" className="border-cyan-100/30 text-cyan-100 hover:bg-cyan-300/10"><FolderOpen className="mr-2 h-4 w-4" /> View product guide</Button>
              </div>
            </Card>
            <Card className="border-[#d4af37]/20 bg-[#0b1211]/80 p-6 text-card-foreground">
              <Share2 className="h-5 w-5 text-cyan-200" />
              <h2 className="mt-4 text-lg font-semibold text-[#f1dc98]">Designed to travel.</h2>
              <p className="mt-2 text-sm leading-6 text-[#bdbab0]">Your exported release will keep a prominent Share control and a Build Your Own Album invitation without interrupting playback.</p>
            </Card>
          </section>
        </div>
      </main>
      <RenewalNotice access={access.data} />
    </div>
  );
}
