import { useLocation } from "wouter";
import { ArrowLeft, CircleAlert, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SubscriptionCancelPage() {
  const [, setLocation] = useLocation();
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#050807] p-5 text-[#f6efdb]">
      <Card className="w-full max-w-xl border-[#d4af37]/30 bg-[#0a100f]/90 text-card-foreground">
        <CardHeader className="items-center border-b border-[#d4af37]/20 text-center">
          <CircleAlert className="h-14 w-14 text-[#e3be54]" />
          <CardTitle className="mt-4 text-3xl text-[#f0d578]">Checkout was not completed.</CardTitle>
          <CardDescription className="text-[#c7c5bb]">No charge was made. Your Free ABCC access remains available.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 p-7">
          <p className="text-center leading-7 text-[#d1cec3]">You can return whenever you are ready. Creator, Master, and Lifetime access are all available from the ABCC plan page.</p>
          <Button onClick={() => setLocation("/subscription")} className="w-full bg-[#d4af37] font-bold text-[#141109] hover:bg-[#f1d775]"><ArrowLeft className="mr-2 h-4 w-4" /> Return to access plans</Button>
          <Button onClick={() => setLocation("/")} variant="outline" className="w-full border-cyan-100/30 text-cyan-100 hover:bg-cyan-300/10"><Home className="mr-2 h-4 w-4" /> Return to workspace</Button>
        </CardContent>
      </Card>
    </main>
  );
}
