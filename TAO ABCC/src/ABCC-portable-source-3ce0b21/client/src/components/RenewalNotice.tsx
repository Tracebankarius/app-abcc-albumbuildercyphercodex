import { CreditCard, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AppRouter } from "../../../server/routers";
import type { inferRouterOutputs } from "@trpc/server";
import { useLocation } from "wouter";

type RouterOutput = inferRouterOutputs<AppRouter>;
type Access = RouterOutput["access"]["current"];

export function RenewalNotice({ access }: { access?: Access }) {
  const [, setLocation] = useLocation();
  if (!access || (access.status !== "grace_quiet" && access.status !== "grace_attention")) return null;

  const dueDate = access.renewalAnchorAt ? new Date(access.renewalAnchorAt).toLocaleDateString() : "your renewal date";
  if (access.status === "grace_quiet") {
    return (
      <aside className="fixed inset-x-3 bottom-3 z-50 rounded-xl border border-[#d4af37]/35 bg-[#10110d]/95 p-3 shadow-[0_0_30px_rgba(0,190,230,0.12)] backdrop-blur sm:inset-x-auto sm:right-5 sm:w-[30rem]">
        <div className="flex items-center gap-3">
          <CreditCard className="h-5 w-5 shrink-0 text-[#ead07a]" />
          <p className="min-w-0 flex-1 text-sm leading-5 text-[#e6e1d1]">Your renewal needs attention. Everything remains available while you update payment details.</p>
          <Button size="sm" onClick={() => setLocation("/subscription")} className="shrink-0 bg-[#d4af37] text-[#141109] hover:bg-[#f1d775]">Renew</Button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="fixed inset-x-0 bottom-0 z-50 max-h-[55dvh] overflow-y-auto border-t border-[#d4af37]/45 bg-[#0a100f]/98 p-7 shadow-[0_-20px_70px_rgba(0,0,0,0.55)] backdrop-blur lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-1/2 lg:border-l lg:border-t-0 lg:p-12">
      <Sparkles className="h-7 w-7 text-cyan-200" />
      <p className="mt-5 text-xs font-semibold tracking-[0.22em] text-cyan-100/70">ABCC RENEWAL REMINDER</p>
      <h2 className="mt-3 text-3xl font-semibold text-[#f3dd8b]">Keep your Creator access moving.</h2>
      <p className="mt-4 max-w-lg leading-7 text-[#d3d0c5]">Your annual renewal originally fell due on {dueDate}. Your workspace remains usable while you renew. Once payment is updated, the next annual period remains anchored to that original anniversary.</p>
      <Button onClick={() => setLocation("/subscription")} className="mt-7 h-12 w-full max-w-md bg-[#d4af37] font-bold text-[#141109] hover:bg-[#f1d775]">Review renewal options</Button>
      <p className="mt-5 max-w-lg text-sm leading-6 text-[#aaa79d]">This reminder stays visible until renewal is resolved, but you can continue working with your albums normally.</p>
    </aside>
  );
}
