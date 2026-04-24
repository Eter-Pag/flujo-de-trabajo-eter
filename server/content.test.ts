import { describe, expect, it, vi, beforeEach } from "vitest";
import { parsePlatforms, serializePlatforms } from "./db";
import type { Platform } from "../drizzle/schema";

// ─── Tests de helpers de serialización ───────────────────────────────────────

describe("parsePlatforms", () => {
  it("parsea un array JSON válido de plataformas", () => {
    const result = parsePlatforms('["facebook","youtube"]');
    expect(result).toEqual(["facebook", "youtube"]);
  });

  it("retorna array vacío para JSON inválido", () => {
    const result = parsePlatforms("not-json");
    expect(result).toEqual([]);
  });

  it("retorna array vacío para null", () => {
    const result = parsePlatforms(null);
    expect(result).toEqual([]);
  });

  it("retorna array vacío para undefined", () => {
    const result = parsePlatforms(undefined);
    expect(result).toEqual([]);
  });

  it("retorna array vacío para string vacío de array", () => {
    const result = parsePlatforms("[]");
    expect(result).toEqual([]);
  });
});

describe("serializePlatforms", () => {
  it("serializa un array de plataformas a JSON", () => {
    const platforms: Platform[] = ["facebook", "instagram"];
    const result = serializePlatforms(platforms);
    expect(result).toBe('["facebook","instagram"]');
  });

  it("serializa un array vacío", () => {
    const result = serializePlatforms([]);
    expect(result).toBe("[]");
  });

  it("es reversible con parsePlatforms", () => {
    const original: Platform[] = ["youtube", "tiktok"];
    const serialized = serializePlatforms(original);
    const parsed = parsePlatforms(serialized);
    expect(parsed).toEqual(original);
  });
});

// ─── Tests del router de auth ─────────────────────────────────────────────────

import { appRouter } from "./routers";
import { COOKIE_NAME } from "../shared/const";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): { ctx: TrpcContext; clearedCookies: { name: string; options: Record<string, unknown> }[] } {
  const clearedCookies: { name: string; options: Record<string, unknown> }[] = [];
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user-001",
    email: "test@eter.com",
    name: "Test User",
    loginMethod: "manus",
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  const ctx: TrpcContext = {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {
      clearCookie: (name: string, options: Record<string, unknown>) => {
        clearedCookies.push({ name, options });
      },
    } as TrpcContext["res"],
  };
  return { ctx, clearedCookies };
}

describe("auth.logout", () => {
  it("limpia la cookie de sesión y retorna success", async () => {
    const { ctx, clearedCookies } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();
    expect(result).toEqual({ success: true });
    expect(clearedCookies).toHaveLength(1);
    expect(clearedCookies[0]?.name).toBe(COOKIE_NAME);
    expect(clearedCookies[0]?.options).toMatchObject({ maxAge: -1, httpOnly: true, path: "/" });
  });
});

describe("auth.me", () => {
  it("retorna el usuario autenticado", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result?.email).toBe("test@eter.com");
    expect(result?.role).toBe("admin");
  });

  it("retorna null para usuario no autenticado", async () => {
    const ctx: TrpcContext = {
      user: null,
      req: { protocol: "https", headers: {} } as TrpcContext["req"],
      res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).toBeNull();
  });
});
