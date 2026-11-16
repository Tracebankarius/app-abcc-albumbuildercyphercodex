import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(import.meta.dirname, "..");

describe("ABCC public landing page", () => {
  it("presents the correct public plan information without requiring sign-in", async () => {
    const page = await readFile(
      path.join(projectRoot, "client", "src", "pages", "ABCCLanding.tsx"),
      "utf8"
    );

    expect(page).toContain("ALBUM BUILDER CYPHER CODEX");
    expect(page).toContain('price: "$3.33"');
    expect(page).toContain('detail: "per year · renews annually"');
    expect(page).toContain('price: "$44"');
    expect(page).toContain('price: "$111.11"');
    expect(page).toContain("No cost to share an album");
    expect(page).toContain("Build your first album");
    expect(page).toContain('const { isAuthenticated, loading } = useAuth()');
    expect(page).toContain('setLocation("/library")');
    expect(page).toContain('setLocation("/subscription")');
    expect(page).toContain("onClick={openWorkspace}");
    expect(page).not.toContain("onClick={startLogin}");
  });

  it("registers the public verification page at /abcc", async () => {
    const app = await readFile(path.join(projectRoot, "client", "src", "App.tsx"), "utf8");

    expect(app).toContain('const ABCCLanding = lazy(() => import("./pages/ABCCLanding"))');
    expect(app).toContain('<Route path={"/abcc"} component={ABCCLanding} />');
    expect(app).toContain('<Route path={"/library"} component={Home} />');
    expect(app).toContain('<Route path={"/"} component={ABCCLanding} />');
  });

  it("sends completed OAuth sign-ins to the private library", async () => {
    const oauth = await readFile(path.join(projectRoot, "server", "_core", "oauth.ts"), "utf8");

    expect(oauth).toContain('res.redirect(302, "/library")');
  });
});
