import { useLocation } from "wouter";
import { CheckCircle2, Disc3, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SubscriptionSuccessPage() {
  const [, setLocation] = useLocation();
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#050807] p-5 text-[#f6efdb]">
      <Card className="w-full max-w-xl border-[#d4af37]/30 bg-[#0a100f]/90 text-card-foreground">
        <CardHeader className="items-center border-b border-[#d4af37]/20 text-center">
          <CheckCircle2 className="h-14 w-14 text-cyan-200" />
          <CardTitle className="mt-4 text-3xl text-[#f0d578]">Your ABCC access is active.</CardTitle>
          <CardDescription className="text-[#c7c5bb]">Welcome to ABCC — Album Builder Cypher Codex.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 p-7 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-[#d4af37]/45 bg-cyan-300/5 shadow-[0_0_30px_rgba(0,203,237,0.15)]"><Disc3 className="h-9 w-9 text-[#e3be54]" /></div>
          <p className="leading-7 text-[#d1cec3]">You can now create, customise, and share releases under your selected access plan. Each shared release keeps a visible invitation for listeners to begin their own album.</p>
          <Button onClick={() => setLocation("/")} className="w-full bg-[#d4af37] font-bold text-[#141109] hover:bg-[#f1d775]"><Home className="mr-2 h-4 w-4" /> Enter your workspace</Button>
        </CardContent>
      </Card>
    </main>
  );
}
