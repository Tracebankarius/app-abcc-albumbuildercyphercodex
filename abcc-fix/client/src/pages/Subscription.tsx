import { useState } from "react";
import { useLocation } from "wouter";
import { Check, Sparkles } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { ABCC, type AbccPlanKey } from "@/lib/abcc";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

type PurchasablePlan = Exclude<AbccPlanKey, "free">;

const planFeatures: Record<AbccPlanKey, string[]> = {
  free: ["10 album projects each year", "Full metadata and artwork editing", "Freely shareable release links", "ABCC attribution on exports"],
  creator: ["30 album projects each year", "Full metadata and artwork editing", "Freely shareable release links", "ABCC attribution on exports"],
  master: ["Unlimited album projects", "Master-level release controls", "Advanced export options as they arrive", "Remove ABCC attribution from eligible exports"],
  lifetime: ["Everything in Master", "Unlimited album projects", "One-time payment", "Permanent Master-level access"],
};

export function SubscriptionPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [selectedPlan, setSelectedPlan] = useState<PurchasablePlan | null>(null);
  const [accessCode, setAccessCode] = useState("");
  const access = trpc.stripe.getSubscriptionStatus.useQuery();
  const createCheckout = trpc.stripe.createCheckoutSession.useMutation();
  const utils = trpc.useUtils();
  const redeemCode = trpc.access.redeemCode.useMutation({
    onSuccess: async (result) => {
      await Promise.all([utils.stripe.getSubscriptionStatus.invalidate(), utils.access.current.invalidate()]);
      setAccessCode("");
      toast.success(`${result.plan === "master" ? "Master" : "Creator"} access is active until ${new Date(result.accessEndsAt).toLocaleDateString()}.`);
    },
    onError: (error) => toast.error(error.message),
  });

  const handleCheckout = async (plan: PurchasablePlan) => {
    if (!user?.email) {
      toast.error("Your account email is unavailable. Please sign in again.");
      return;
    }
    setSelectedPlan(plan);
    try {
      const result = await createCheckout.mutateAsync({ email: user.email, plan });
      if (result.url) window.location.assign(result.url);
      else toast.error("Checkout could not be started. Please try again.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Checkout could not be started. Please try again.");
    } finally {
      setSelectedPlan(null);
    }
  };

  const currentPlan = access.data?.plan ?? "free";
  const activeStatus = access.data?.status === "active" || access.data?.status === "grace_quiet" || access.data?.status === "grace_attention";

  return (
    <main className="min-h-screen bg-[#050807] p-5 text-[#f6efdb] sm:p-8">
      <div className="mx-auto max-w-6xl py-8 sm:py-14">
        <p className="text-center text-xs font-semibold tracking-[0.28em] text-cyan-100/75">ABCC · ACCESS PLANS</p>
        <h1 className="mt-4 text-center text-4xl font-semibold tracking-[-0.04em] text-[#f7edd1] sm:text-5xl">Choose the way you build.</h1>
        <p className="mx-auto mt-4 max-w-2xl text-center leading-7 text-[#c7c5bb]">Start free, keep shared albums moving, and choose more capacity only when you need it. Annual plans renew automatically unless cancelled.</p>

        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {(Object.keys(ABCC.plans) as AbccPlanKey[]).map((key) => {
            const plan = ABCC.plans[key];
            const isCurrent = currentPlan === key && activeStatus;
            const isPaid = key !== "free";
            const purchasable = key as PurchasablePlan;
            return (
              <Card key={key} className={`flex flex-col border ${isCurrent ? "border-cyan-200/55 bg-cyan-300/5" : "border-[#d4af37]/25 bg-[#0a100f]/85"} text-card-foreground`}>
                <CardHeader>
                  <CardTitle className="text-2xl text-[#f0d578]">{plan.name}</CardTitle>
                  <CardDescription className="text-[#c7c5bb]">{plan.allowanceLabel}</CardDescription>
                  <p className="pt-3 text-3xl font-semibold text-[#fff0b2]">{plan.priceLabel}</p>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col">
                  <ul className="space-y-3 text-sm leading-6 text-[#d5d2c7]">
                    {planFeatures[key].map((feature) => <li key={feature} className="flex gap-2"><Check className="mt-1 h-3.5 w-3.5 shrink-0 text-cyan-200" />{feature}</li>)}
                  </ul>
                  <div className="mt-7">
                    {isCurrent ? (
                      <div className="rounded-lg border border-cyan-200/25 bg-cyan-300/5 p-3 text-center text-sm text-cyan-50">Your current access</div>
                    ) : isPaid ? (
                      <Button onClick={() => handleCheckout(purchasable)} disabled={createCheckout.isPending} className="w-full bg-[#d4af37] font-bold text-[#141109] hover:bg-[#f1d775]">
                        <Sparkles className="mr-2 h-4 w-4" /> {createCheckout.isPending && selectedPlan === key ? "Opening checkout…" : `Choose ${plan.name}`}
                      </Button>
                    ) : (
                      <Button onClick={() => setLocation("/")} variant="outline" className="w-full border-cyan-100/30 text-cyan-100 hover:bg-cyan-300/10">Continue free</Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <section className="mx-auto mt-8 max-w-3xl rounded-2xl border border-cyan-100/20 bg-[radial-gradient(circle_at_85%_0%,rgba(0,210,255,.12),transparent_42%),#0a100f] p-5"><p className="text-xs font-semibold tracking-[0.2em] text-cyan-100/75">TRIAL ACCESS</p><h2 className="mt-2 text-xl font-semibold text-[#f4e7b4]">Have an ABCC access code?</h2><p className="mt-2 text-sm leading-6 text-[#c7c5bb]">Redeem an owner-issued code for temporary Creator or Master access. A code can only be used within its stated limit and does not collect payment details.</p><div className="mt-4 flex flex-col gap-3 sm:flex-row"><Input value={accessCode} onChange={(event) => setAccessCode(event.target.value.toUpperCase())} placeholder="ABCC-XXXXXX-XXXXXX" className="border-cyan-100/25 bg-black/30 font-mono text-[#f7edd1]" /><Button disabled={redeemCode.isPending || accessCode.trim().length < 8} onClick={() => redeemCode.mutate({ code: accessCode.trim() })} className="bg-[#d4af37] text-[#11110b] hover:bg-[#eed071]">{redeemCode.isPending ? "Redeeming…" : "Redeem code"}</Button></div></section>

        <section className="mx-auto mt-8 max-w-3xl rounded-2xl border border-[#d4af37]/20 bg-black/20 p-5 text-sm leading-6 text-[#bcb9af]">
          <p><strong className="font-semibold text-[#ebd985]">Renewal tolerance:</strong> if a yearly payment needs attention, your workspace remains usable for six months. The first three months use a quiet reminder; the following three use a persistent renewal panel. A successful late payment keeps the annual date anchored to the original anniversary.</p>
          <p className="mt-3"><strong className="font-semibold text-[#ebd985]">Attribution:</strong> Free and Creator exports include ABCC attribution. Master and Lifetime can remove it from eligible exports.</p>
        </section>
      </div>
    </main>
  );
}
