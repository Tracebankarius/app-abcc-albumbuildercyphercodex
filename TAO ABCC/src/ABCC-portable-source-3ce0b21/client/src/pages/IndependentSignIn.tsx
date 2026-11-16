import { Link } from "wouter";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { startLogin } from "@/const";
import { useLocation } from "wouter";

export default function IndependentSignIn() {
  const status = trpc.independentAuth.status.useQuery();
  const [, setLocation] = useLocation();
  const [mode, setMode] = useState<"signIn" | "register">("signIn");
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const signIn = trpc.independentAuth.signIn.useMutation({ onSuccess: () => setLocation("/library"), onError: (error) => setMessage(error.message) });
  const register = trpc.independentAuth.register.useMutation({ onSuccess: () => setMessage("Check your email for a verification link. If the address is already active, you will receive instructions only when appropriate."), onError: (error) => setMessage(error.message) });
  const requestReset = trpc.independentAuth.requestPinReset.useMutation({ onSuccess: () => setMessage("If this verified creator email is eligible, PIN-reset instructions have been sent."), onError: (error) => setMessage(error.message) });
  const enabled = status.data?.enabled === true;
  return <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_72%_5%,rgba(0,210,255,.12),transparent_30%),#050807] p-5 text-[#f7edd1]">
    <section className="w-full max-w-md rounded-3xl border border-[#d4af37]/25 bg-[#0b1211]/90 p-6 shadow-2xl sm:p-8">
      <Link href="/abcc" className="text-xs font-semibold tracking-[.16em] text-cyan-100 hover:text-white">ABCC · ALBUM BUILDER CYPHER CODEX</Link>
      <div className="mt-8 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#d4af37]/35 bg-[#d4af37]/10 text-[#e6c85f]"><KeyRound className="h-6 w-6" /></div>
      <h1 className="mt-5 text-3xl font-semibold tracking-[-.03em]">Your album space.</h1>
      <p className="mt-3 text-sm leading-6 text-[#c7c5bb]">ABCC uses a verified email and four-digit PIN. Your drafts, editions, and access stay linked to one creator account.</p>
      <div className="mt-6 grid grid-cols-2 rounded-xl border border-cyan-100/15 bg-black/20 p-1"><button type="button" onClick={() => setMode("signIn")} className={`rounded-lg px-3 py-2 text-sm ${mode === "signIn" ? "bg-cyan-100/10 text-cyan-50" : "text-[#aaa79d]"}`}>Sign in</button><button type="button" onClick={() => setMode("register")} className={`rounded-lg px-3 py-2 text-sm ${mode === "register" ? "bg-cyan-100/10 text-cyan-50" : "text-[#aaa79d]"}`}>Create account</button></div>
      <label className="mt-7 block text-sm">Email address<Input disabled={!enabled} value={email} onChange={(event) => setEmail(event.target.value)} inputMode="email" placeholder="you@example.com" className="mt-2 border-[#d4af37]/25 bg-black/30 text-[#f7edd1] disabled:opacity-50" /></label>
      <label className="mt-4 block text-sm">Four-digit PIN<Input disabled={!enabled} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" maxLength={4} placeholder="••••" type="password" className="mt-2 border-[#d4af37]/25 bg-black/30 text-[#f7edd1] disabled:opacity-50" /></label>
      {enabled ? <p className="mt-5 rounded-xl border border-cyan-100/20 bg-cyan-100/5 p-3 text-xs leading-5 text-cyan-50">Independent sign-in is enabled. The next migration step will add verified email delivery, account setup, and secure recovery to this route.</p> : <div className="mt-5 rounded-xl border border-[#d4af37]/20 bg-black/25 p-3 text-xs leading-5 text-[#d7d4ca]"><ShieldCheck className="mr-1 inline h-4 w-4 text-cyan-100" />Independent sign-in is deliberately not active yet. It will only open after the owner configures a secure PIN pepper, verified sender, email delivery, and a final HTTPS ABCC address. This avoids taking credentials before recovery is ready.</div>}
      {message && <p className="mt-4 rounded-xl border border-cyan-100/20 bg-cyan-100/5 p-3 text-xs leading-5 text-cyan-50">{message}</p>}
      <Button disabled={!enabled || pin.length !== 4 || !email.trim() || signIn.isPending || register.isPending} onClick={() => mode === "signIn" ? signIn.mutate({ email, pin }) : register.mutate({ email, pin })} className="mt-5 w-full bg-[#d4af37] text-[#11110b] disabled:opacity-45">{mode === "signIn" ? "Continue with email & PIN" : "Create account"}</Button>
      {mode === "signIn" && <button type="button" disabled={!enabled || requestReset.isPending || !email.trim()} onClick={() => requestReset.mutate({ email })} className="mt-4 w-full text-center text-xs text-cyan-100 underline-offset-4 hover:underline disabled:opacity-45">Forgot PIN?</button>}
      <button type="button" onClick={() => startLogin()} className="mt-4 w-full text-center text-xs text-cyan-100 underline-offset-4 hover:underline">Use the temporary development sign-in</button>
      <p className="mt-6 text-center text-xs text-[#9da099]">Forgot PIN will be sent only to your verified email. ABCC never displays or stores your PIN as plain text.</p>
    </section>
  </main>;
}
