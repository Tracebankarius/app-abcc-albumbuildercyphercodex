import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import { parse as parseCookie } from "cookie";
import { getIndependentSessionByHash, getUserById } from "../db";
import { hashIndependentToken } from "../independentAuth";
import { INDEPENDENT_SESSION_COOKIE } from "./cookies";
import { sdk } from "./sdk";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  const rawSession = parseCookie(opts.req.headers.cookie ?? "")[INDEPENDENT_SESSION_COOKIE];
  if (rawSession) {
    try {
      const session = await getIndependentSessionByHash(hashIndependentToken(rawSession));
      if (session && !session.revokedAt && session.expiresAt > new Date()) user = await getUserById(session.userId) ?? null;
    } catch {
      user = null;
    }
  }
  if (!user) {
    try {
      user = await sdk.authenticateRequest(opts.req);
    } catch {
      user = null;
    }
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
