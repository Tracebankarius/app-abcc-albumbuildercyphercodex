import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import NotFound from "@/pages/NotFound";
import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

const Home = lazy(() => import("./pages/Home"));
const ABCCLanding = lazy(() => import("./pages/ABCCLanding"));
const ABCCTrust = lazy(() => import("./pages/ABCCTrust"));
const PublicRelease = lazy(() => import("./pages/PublicRelease"));
const AlbumStudio = lazy(() => import("./pages/AlbumStudio"));
const ControlCentre = lazy(() => import("./pages/ControlCentre"));
const SubscriptionPage = lazy(async () => ({ default: (await import("./pages/Subscription")).SubscriptionPage }));
const SubscriptionSuccessPage = lazy(async () => ({ default: (await import("./pages/SubscriptionSuccess")).SubscriptionSuccessPage }));
const SubscriptionCancelPage = lazy(async () => ({ default: (await import("./pages/SubscriptionCancel")).SubscriptionCancelPage }));
const IndependentSignIn = lazy(() => import("./pages/IndependentSignIn"));
const IndependentEmailVerification = lazy(() => import("./pages/IndependentEmailVerification"));
const IndependentPinReset = lazy(() => import("./pages/IndependentPinReset"));

function Router() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#050807] text-[#e2bd51]">Loading ABCC…</main>}>
      <Switch>
        <Route path={"/abcc"} component={ABCCLanding} />
        <Route path={"/abcc/trust"} component={ABCCTrust} />
        <Route path={"/r/:slug"} component={PublicRelease} />
        <Route path={"/studio/:albumId"} component={AlbumStudio} />
        <Route path={"/control"} component={ControlCentre} />
        <Route path={"/library"} component={Home} />
        <Route path={"/subscription"} component={SubscriptionPage} />
        <Route path={"/subscription/success"} component={SubscriptionSuccessPage} />
        <Route path={"/subscription/cancel"} component={SubscriptionCancelPage} />
        <Route path={"/sign-in"} component={IndependentSignIn} />
        <Route path={"/sign-in/verify"} component={IndependentEmailVerification} />
        <Route path={"/sign-in/reset"} component={IndependentPinReset} />
        <Route path={"/"} component={ABCCLanding} />
        <Route path={"/404"} component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="dark"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
