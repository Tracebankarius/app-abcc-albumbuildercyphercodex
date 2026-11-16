import { ArrowRight, Download, Disc3, LockKeyhole, Share2, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { startLogin } from "@/const";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const plans = [
  {
    name: "Free",
    price: "$0",
    detail: "10 album projects per year",
    emphasis: "A place to begin building and sharing.",
  },
  {
    name: "Creator",
    price: "$3.33",
    detail: "per year · renews annually",
    emphasis: "Up to 30 album projects and expanded creation tools.",
  },
  {
    name: "Master",
    price: "$44",
    detail: "per year · renews annually",
    emphasis: "Unlimited albums and advanced release controls.",
  },
  {
    name: "Lifetime",
    price: "$111.11",
    detail: "one-time payment",
    emphasis: "Permanent access to the Master-level toolset.",
  },
];

export default function ABCCLanding() {
  const { isAuthenticated, loading } = useAuth();
  const [, setLocation] = useLocation();
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installMessage, setInstallMessage] = useState<string | null>(null);
  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  }, []);
  const installAbcc = async () => {
    if (!installPrompt) {
      setInstallMessage("When ABCC is opened on its final HTTPS domain in a supported browser, use that browser’s Install app or Add to desktop menu to create the ABCC icon.");
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallMessage(choice.outcome === "accepted" ? "ABCC is being added by your browser." : "The browser install was dismissed. You can install ABCC later from this page.");
    setInstallPrompt(null);
  };
  const openWorkspace = () => {
    if (isAuthenticated) {
      setLocation("/library");
      return;
    }
    startLogin();
  };
  const openPlanSelection = () => {
    if (isAuthenticated) {
      setLocation("/subscription");
      return;
    }
    startLogin();
  };
  const workspaceActionLabel = isAuthenticated ? "Open your library" : loading ? "Checking your workspace…" : "Start building";
  return (
    <main className="min-h-screen overflow-hidden bg-[#050807] text-[#f7f0d6] selection:bg-cyan-300/30">
      <div className="pointer-events-none fixed inset-0 opacity-70" aria-hidden="true">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(16,131,158,0.24),transparent_28%),radial-gradient(circle_at_80%_18%,rgba(212,175,55,0.18),transparent_24%),radial-gradient(circle_at_55%_85%,rgba(1,130,178,0.15),transparent_36%)]" />
        <div className="absolute -left-36 top-20 h-[28rem] w-[28rem] rounded-full border border-cyan-200/10 shadow-[0_0_90px_rgba(20,185,210,0.16)]" />
        <div className="absolute -right-24 top-[26rem] h-[24rem] w-[24rem] rounded-full border border-[#d4af37]/15 shadow-[0_0_100px_rgba(212,175,55,0.14)]" />
        <div className="absolute inset-x-0 top-[38%] h-px bg-gradient-to-r from-transparent via-cyan-300/45 to-transparent" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-7xl flex-col px-5 py-6 sm:px-8 lg:px-12">
        <header className="flex items-center justify-between gap-4 border-b border-[#d4af37]/20 pb-5">
          <a href="#top" className="flex items-center gap-3" aria-label="ABCC home">
            <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-[#d4af37]/65 bg-[#0a1111] shadow-[0_0_24px_rgba(0,206,255,0.18)]">
              <img src="/manus-storage/abcc-app-icon_cdd80ab4.png" alt="" className="h-full w-full object-cover" />
            </span>
            <span>
              <span className="block text-xs font-semibold tracking-[0.34em] text-cyan-200/80">ABCC</span>
              <span className="block text-[11px] tracking-[0.12em] text-[#e8d7a2]/75">ALBUM BUILDER CYPHER CODEX</span>
            </span>
          </a>
          <Button
            onClick={openWorkspace}
            disabled={loading}
            variant="outline"
            className="border-[#d4af37]/60 bg-black/20 text-[#f4d879] hover:border-cyan-200/70 hover:bg-cyan-300/10 hover:text-[#fff4c8]"
          >
            {workspaceActionLabel}
          </Button>
        </header>

        <section id="top" className="grid flex-1 items-center gap-12 py-16 lg:grid-cols-[1.12fr_0.88fr] lg:py-24">
          <div className="max-w-3xl">
            <p className="mb-5 text-xs font-semibold tracking-[0.32em] text-cyan-200/80">MAKE IT · PACKAGE IT · SHARE IT</p>
            <h1 className="max-w-3xl text-5xl font-semibold leading-[0.98] tracking-[-0.045em] text-[#fbf5df] sm:text-6xl lg:text-7xl">
              Build an album that feels like a <span className="text-[#e2bd51]">physical release.</span>
            </h1>
            <p className="mt-7 max-w-2xl text-lg leading-8 text-[#d9d6c8]/85">
              ABCC is a digital album-building platform for creators who want to package music, artwork, and metadata into a beautiful release that can be freely shared with listeners.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button
                onClick={openWorkspace}
                disabled={loading}
                className="h-12 bg-gradient-to-r from-[#d4af37] via-[#f4d773] to-[#c59a2b] px-6 font-bold text-[#121009] shadow-[0_0_34px_rgba(212,175,55,0.3)] hover:brightness-110"
              >
                {isAuthenticated ? "Open your library" : loading ? "Checking your workspace…" : "Build your first album"} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              <a
                href="#plans"
                className="inline-flex h-12 items-center justify-center rounded-md border border-cyan-200/35 bg-cyan-300/5 px-6 text-sm font-semibold text-cyan-100 transition-colors hover:bg-cyan-300/12"
              >
                View access plans
              </a>
              <Button onClick={installAbcc} variant="ghost" className="h-12 px-4 text-cyan-100 hover:bg-cyan-100/10"><Download className="mr-2 h-4 w-4" />Install ABCC</Button>
            </div>
            {installMessage && <p className="mt-3 max-w-xl text-sm leading-6 text-cyan-100/80" role="status">{installMessage}</p>}
            <p className="mt-5 text-sm text-[#b8b4a5]">No cost to share an album. Every shared album can invite the next creator to begin.</p>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="aspect-square rounded-[2rem] border border-[#d4af37]/45 bg-[radial-gradient(circle_at_50%_44%,rgba(10,174,211,0.28),transparent_22%),radial-gradient(circle_at_50%_50%,rgba(212,175,55,0.20),transparent_50%),linear-gradient(145deg,#101414,#050807_68%)] p-8 shadow-[0_0_85px_rgba(0,211,255,0.12),inset_0_0_70px_rgba(212,175,55,0.08)]">
              <div className="relative flex h-full items-center justify-center overflow-hidden rounded-[1.4rem] border border-[#d4af37]/25 bg-black/35">
                <div className="absolute h-[68%] w-[68%] rounded-full border border-[#d4af37]/70 shadow-[0_0_40px_rgba(212,175,55,0.32)]" />
                <div className="absolute h-[68%] w-[68%] rotate-[58deg] border border-cyan-200/45" />
                <div className="absolute h-[68%] w-[68%] rotate-[-58deg] border border-cyan-200/35" />
                <div className="absolute h-[44%] w-[44%] rounded-full border border-[#e4c25e]/80 bg-[#090c0c] shadow-[0_0_45px_rgba(0,216,255,0.23)]" />
                <div className="absolute h-5 w-5 rounded-full border border-cyan-100/70 bg-[#061116] shadow-[0_0_28px_rgba(66,231,255,0.9)]" />
                <span className="relative mt-[72%] text-center text-[10px] font-semibold tracking-[0.28em] text-[#e8d28d]/75">YOUR RELEASE · YOUR FORM</span>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-5 rounded-xl border border-cyan-200/25 bg-[#081113]/85 px-4 py-3 shadow-xl backdrop-blur">
              <p className="text-[10px] uppercase tracking-[0.2em] text-cyan-100/65">Creator control</p>
              <p className="mt-1 text-sm text-[#f6e9bd]">Artwork · metadata · tracks</p>
            </div>
          </div>
        </section>

        <section className="grid gap-4 border-y border-[#d4af37]/15 py-6 md:grid-cols-3">
          {[
            { icon: Sparkles, title: "Customize the release", copy: "Arrange artwork, track details, colours, type, and visual layers in one album object." },
            { icon: Share2, title: "Share without friction", copy: "Give listeners a release they can open, play, pass on, and discover from any device." },
            { icon: LockKeyhole, title: "Keep the master intact", copy: "Owner-controlled publishing preserves the released edition while you retain your creator access." },
          ].map(({ icon: Icon, title, copy }) => (
            <article key={title} className="flex gap-4 rounded-xl p-3">
              <Icon className="mt-1 h-5 w-5 shrink-0 text-cyan-200" />
              <div>
                <h2 className="font-semibold text-[#f1dc98]">{title}</h2>
                <p className="mt-1 text-sm leading-6 text-[#c8c5bb]/75">{copy}</p>
              </div>
            </article>
          ))}
        </section>

        <section id="plans" className="py-16 lg:py-20">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.26em] text-cyan-200/75">ANNUAL CREATOR ACCESS</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#f8f0d8] sm:text-4xl">Start free. Keep the release moving.</h2>
            <p className="mt-3 leading-7 text-[#c8c5bb]/80">Annual plans renew automatically unless cancelled. Paid access expands the number of releases and the tools available to package them.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {plans.map((plan) => (
              <article key={plan.name} className="group rounded-2xl border border-[#d4af37]/20 bg-[#0a100f]/75 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-transform duration-200 hover:-translate-y-1 hover:border-cyan-200/45">
                <h3 className="text-lg font-semibold text-[#e9cf78]">{plan.name}</h3>
                <p className="mt-5 text-4xl font-semibold tracking-[-0.04em] text-[#fff7dc]">{plan.price}</p>
                <p className="mt-1 text-xs tracking-[0.05em] text-cyan-100/65">{plan.detail}</p>
                <p className="mt-6 min-h-12 text-sm leading-6 text-[#c7c4ba]/80">{plan.emphasis}</p>
                <Button onClick={openPlanSelection} disabled={loading} variant="outline" className="mt-6 w-full border-[#d4af37]/40 bg-transparent text-[#e8d69b] hover:bg-[#d4af37]/10 hover:text-[#fff6d9]">
                  {isAuthenticated ? "Manage plans" : loading ? "Checking your workspace…" : `Choose ${plan.name}`}
                </Button>
              </article>
            ))}
          </div>
        </section>

        <footer className="flex flex-col gap-4 border-t border-[#d4af37]/20 py-8 text-sm text-[#aaa79c] sm:flex-row sm:items-center sm:justify-between">
          <p>ABCC — Album Builder Cypher Codex</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p>Digital album creation, annual creator access, and freely shareable releases.</p>
            <a href="/abcc/trust" className="text-cyan-200 underline underline-offset-4 hover:text-[#f4d879]">Service information</a>
          </div>
        </footer>
      </div>
    </main>
  );
}
