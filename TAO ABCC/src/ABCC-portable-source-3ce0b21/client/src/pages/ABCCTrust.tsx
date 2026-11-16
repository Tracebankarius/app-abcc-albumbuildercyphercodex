import { Link } from "wouter";

const supportEmail = import.meta.env.VITE_ABCC_SUPPORT_EMAIL as string | undefined;

export default function ABCCTrust() {
  return (
    <main className="min-h-screen bg-[#050807] px-5 py-8 text-[#f5efd9] sm:px-8 lg:px-12">
      <article className="mx-auto max-w-3xl rounded-3xl border border-[#d4af37]/25 bg-[#0a100f]/85 p-6 shadow-[0_0_80px_rgba(0,205,255,0.08)] sm:p-10">
        <p className="text-xs font-semibold tracking-[0.3em] text-cyan-200/80">ABCC · SERVICE INFORMATION</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-[#f4dfa0]">Creator trust and service information</h1>
        <p className="mt-5 leading-7 text-[#d7d2c1]/85">
          Album Builder Cypher Codex (ABCC) is a creator tool for packaging music, artwork, and editable metadata into shareable digital album releases.
          Listeners may open and share released albums freely. Creators retain control of their drafts and publish dated release editions.
        </p>

        <div className="mt-9 space-y-7 text-sm leading-7 text-[#d7d2c1]/85">
          <section>
            <h2 className="text-lg font-semibold text-[#f1d67d]">Access and renewal</h2>
            <p>Creator and Master access renew annually unless cancelled. If a scheduled renewal cannot be collected, ABCC is designed to preserve creator access through a staged reminder and grace period before paid-only entitlements step down.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-[#f1d67d]">Creator content</h2>
            <p>Creators are responsible for ensuring they have the rights and permissions required to upload, publish, and share their music, artwork, lyrics, fonts, video, links, and metadata.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-[#f1d67d]">Release editions</h2>
            <p>A published ABCC release is a versioned public edition. The creator can make a later edition from their own draft, while listeners receive the released edition as published.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-[#f1d67d]">Privacy and payments</h2>
            <p>Payment details are handled by the selected payment provider. ABCC uses account and release data only to provide creation, access, sharing, and support functions. Final privacy, cancellation, refund, and contact terms will be reviewed and published by the business owner before public launch.</p>
          </section>
        </div>

        <div className="mt-10 border-t border-[#d4af37]/20 pt-6 text-sm text-[#c9c3b0]">
          <p><span className="font-semibold text-[#f1d67d]">Support:</span> {supportEmail ? <a className="text-cyan-200 underline underline-offset-4" href={`mailto:${supportEmail}`}>{supportEmail}</a> : "Support contact will be published before the public launch."}</p>
          <Link href="/abcc" className="mt-5 inline-flex text-cyan-200 underline underline-offset-4">Return to ABCC</Link>
        </div>
      </article>
    </main>
  );
}
