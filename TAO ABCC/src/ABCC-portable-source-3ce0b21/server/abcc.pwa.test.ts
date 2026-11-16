import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC offline shell contract", () => {
  it("registers a manifest and service worker without caching private API responses, media, or stale navigation bundles", () => {
    const root = resolve(process.cwd());
    const entry = readFileSync(resolve(root, "client/src/main.tsx"), "utf8");
    const worker = readFileSync(resolve(root, "client/public/service-worker.js"), "utf8");
    const manifest = readFileSync(resolve(root, "client/public/manifest.webmanifest"), "utf8");
    expect(entry).toContain('navigator.serviceWorker.register("/service-worker.js")');
    expect(worker).toContain('url.pathname.startsWith("/api/")');
    expect(worker).toContain('request.destination === "audio"');
    expect(worker).toContain('const CACHE = "abcc-shell-v2"');
    expect(worker).toContain('fetch(request).catch(() => caches.match("/offline.html"))');
    const navigationBranch = worker.split('if (request.mode === "navigate")')[1]?.split('event.respondWith(caches.match')[0] ?? "";
    expect(navigationBranch).not.toContain('cache.put(request, copy)');
    expect(manifest).toContain('"short_name": "ABCC"');
  });
});
