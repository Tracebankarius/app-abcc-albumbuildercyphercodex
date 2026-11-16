import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ShieldCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";

export default function IndependentEmailVerification() {
  const [token] = useState(() => new URLSearchParams(window.location.search).get("token") ?? "");
  const verify = trpc.independentAuth.verifyEmail.useMutation();
  useEffect(() => { if (token && !verify.isPending && !verify.data && !verify.error) verify.mutate({ token }); }, [token]);
  const text = verify.isSuccess ? "Your email is verified. You can now sign in with your four-digit PIN." : verify.isError ? verify.error.message : "Verifying your creator email…";
  return <main className="grid min-h-screen place-items-center bg-[#050807] p-5 text-[#f7edd1]"><section className="w-full max-w-md rounded-3xl border border-cyan-100/20 bg-[#0b1211] p-7 text-center"><ShieldCheck className="mx-auto h-9 w-9 text-cyan-100" /><h1 className="mt-4 text-2xl font-semibold">ABCC email verification</h1><p className="mt-3 text-sm leading-6 text-[#c7c5bb]">{text}</p><Link href="/sign-in" className="mt-6 inline-block text-sm text-[#e6c85f] underline-offset-4 hover:underline">Return to sign in</Link></section></main>;
}
