import { useState } from "react";
import { Link, useLocation } from "wouter";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";

export default function IndependentPinReset() {
  const [, setLocation] = useLocation();
  const [token] = useState(() => new URLSearchParams(window.location.search).get("token") ?? "");
  const [pin, setPin] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const reset = trpc.independentAuth.resetPin.useMutation({ onSuccess: () => setLocation("/library") });
  const valid = token.length >= 20 && pin.length === 4 && pin === confirmation;
  return <main className="grid min-h-screen place-items-center bg-[#050807] p-5 text-[#f7edd1]"><section className="w-full max-w-md rounded-3xl border border-[#d4af37]/25 bg-[#0b1211] p-7"><KeyRound className="h-8 w-8 text-[#e6c85f]" /><h1 className="mt-4 text-2xl font-semibold">Choose a new PIN</h1><p className="mt-2 text-sm leading-6 text-[#c7c5bb]">This one-time link revokes earlier ABCC independent sessions after a successful reset.</p><label className="mt-6 block text-sm">New four-digit PIN<Input value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" type="password" maxLength={4} className="mt-2 border-[#d4af37]/25 bg-black/30 text-[#f7edd1]" /></label><label className="mt-4 block text-sm">Confirm PIN<Input value={confirmation} onChange={(event) => setConfirmation(event.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" type="password" maxLength={4} className="mt-2 border-[#d4af37]/25 bg-black/30 text-[#f7edd1]" /></label>{reset.error && <p className="mt-4 text-sm text-red-200">{reset.error.message}</p>}<Button disabled={!valid || reset.isPending} onClick={() => reset.mutate({ token, pin })} className="mt-6 w-full bg-[#d4af37] text-[#11110b]">Reset PIN</Button><Link href="/sign-in" className="mt-5 block text-center text-xs text-cyan-100">Return to sign in</Link></section></main>;
}
