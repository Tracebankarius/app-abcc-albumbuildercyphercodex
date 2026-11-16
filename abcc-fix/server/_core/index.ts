import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { registerStripeWebhook } from "../stripeWebhook";
import { streamPortableReleaseZip } from "../releases";
import { registerAudioTagRoute } from "../audioTagRoute";
import { sdk } from "./sdk";
import * as db from "../db";
import { createReleaseSocialPreview, isSocialCrawler } from "../releaseSocialPreview";
import type { AbccReleaseManifest } from "../../shared/releaseManifest";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  registerStripeWebhook(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  registerAudioTagRoute(app, (req) => sdk.authenticateRequest(req));
  app.get("/api/releases/:albumId/:slug.zip", async (req, res) => {
    const user = await sdk.authenticateRequest(req).catch(() => null);
    const albumId = Number(req.params.albumId);
    if (!user || !Number.isInteger(albumId) || albumId <= 0) return res.status(404).end();
    const canonicalUrl = process.env.PUBLIC_APP_ORIGIN;
    if (!canonicalUrl) return res.status(503).end();
    try {
      const archive = await streamPortableReleaseZip({ userId: user.id, albumId, slug: req.params.slug, canonicalUrl });
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", `attachment; filename="${req.params.slug.replace(/[^a-zA-Z0-9._-]/g, "-")}.zip"`);
      res.setHeader("Content-Length", String(archive.buffer.length));
      res.setHeader("Cache-Control", "private, no-store");
      return res.send(archive.buffer);
    } catch {
      return res.status(404).end();
    }
  });
  app.get("/r/:slug", async (req, res, next) => {
    if (!isSocialCrawler(req.get("user-agent"))) return next();
    const release = await db.getPublicReleaseBySlug(req.params.slug).catch(() => undefined);
    if (!release?.manifestJson) return res.status(404).end();
    const canonicalOrigin = process.env.PUBLIC_APP_ORIGIN ?? `${req.protocol}://${req.get("host")}`;
    res.setHeader("Vary", "User-Agent");
    res.setHeader("Cache-Control", "public, max-age=300");
    return res.type("html").send(createReleaseSocialPreview({
      slug: release.slug,
      manifest: JSON.parse(release.manifestJson) as AbccReleaseManifest,
      canonicalOrigin,
    }));
  });
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
