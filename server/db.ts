import { and, eq, gte, lte, like, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, pages, videos, type Page, type Video, type Platform, type VideoStatus } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── Helpers de serialización ────────────────────────────────────────────────

export function parsePlatforms(json: string | null | undefined): Platform[] {
  try {
    return JSON.parse(json ?? "[]") as Platform[];
  } catch {
    return [];
  }
}

export function serializePlatforms(platforms: Platform[]): string {
  return JSON.stringify(platforms);
}

// ─── Tipos enriquecidos ───────────────────────────────────────────────────────

export type PageWithPlatforms = Omit<Page, "platformsJson"> & { platforms: Platform[] };
export type VideoWithPlatforms = Omit<Video, "platformsJson"> & { platforms: Platform[] };

function enrichPage(p: Page): PageWithPlatforms {
  const { platformsJson, ...rest } = p;
  return { ...rest, platforms: parsePlatforms(platformsJson) };
}

function enrichVideo(v: Video): VideoWithPlatforms {
  const { platformsJson, ...rest } = v;
  return { ...rest, platforms: parsePlatforms(platformsJson) };
}

// ─── Users ────────────────────────────────────────────────────────────────────

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user: database not available"); return; }

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;

  for (const field of textFields) {
    const value = user[field];
    if (value === undefined) continue;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  }
  if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
  else if (user.openId === ENV.ownerOpenId) { values.role = 'admin'; updateSet.role = 'admin'; }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Pages ────────────────────────────────────────────────────────────────────

export async function listPages(): Promise<PageWithPlatforms[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select().from(pages).orderBy(pages.name);
  return rows.map(enrichPage);
}

export async function getPageById(id: number): Promise<PageWithPlatforms | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(pages).where(eq(pages.id, id)).limit(1);
  return rows.length > 0 ? enrichPage(rows[0]) : undefined;
}

export async function createPage(data: {
  name: string;
  description?: string;
  platforms: Platform[];
  alertThreshold?: number;
  alertWindowDays?: number;
}): Promise<PageWithPlatforms> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(pages).values({
    name: data.name,
    description: data.description ?? null,
    platformsJson: serializePlatforms(data.platforms),
    alertThreshold: data.alertThreshold ?? 3,
    alertWindowDays: data.alertWindowDays ?? 7,
  });
  const insertId = (result as unknown as [{ insertId: number }])[0].insertId;
  const page = await getPageById(insertId);
  if (!page) throw new Error("Failed to retrieve created page");
  return page;
}

export async function updatePage(id: number, data: {
  name?: string;
  description?: string | null;
  platforms?: Platform[];
  alertThreshold?: number;
  alertWindowDays?: number;
}): Promise<PageWithPlatforms | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const updateData: Record<string, unknown> = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.platforms !== undefined) updateData.platformsJson = serializePlatforms(data.platforms);
  if (data.alertThreshold !== undefined) updateData.alertThreshold = data.alertThreshold;
  if (data.alertWindowDays !== undefined) updateData.alertWindowDays = data.alertWindowDays;
  if (Object.keys(updateData).length > 0) {
    await db.update(pages).set(updateData).where(eq(pages.id, id));
  }
  return getPageById(id);
}

export async function deletePage(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(pages).where(eq(pages.id, id));
}

// ─── Videos ───────────────────────────────────────────────────────────────────

export type VideoFilters = {
  pageId?: number;
  platform?: Platform;
  status?: VideoStatus;
  search?: string;
  from?: Date;
  to?: Date;
};

export async function listVideos(filters: VideoFilters = {}): Promise<VideoWithPlatforms[]> {
  const db = await getDb();
  if (!db) return [];

  const conditions = [];
  if (filters.pageId !== undefined) conditions.push(eq(videos.pageId, filters.pageId));
  if (filters.status !== undefined) conditions.push(eq(videos.status, filters.status));
  if (filters.from !== undefined) conditions.push(gte(videos.scheduledAt, filters.from));
  if (filters.to !== undefined) conditions.push(lte(videos.scheduledAt, filters.to));
  if (filters.search) conditions.push(like(videos.title, `%${filters.search}%`));

  const rows = conditions.length > 0
    ? await db.select().from(videos).where(and(...conditions)).orderBy(videos.scheduledAt)
    : await db.select().from(videos).orderBy(videos.scheduledAt);

  const enriched = rows.map(enrichVideo);

  // Filtro de plataforma en memoria (JSON column)
  if (filters.platform) {
    return enriched.filter(v => v.platforms.includes(filters.platform!));
  }
  return enriched;
}

export async function getVideoById(id: number): Promise<VideoWithPlatforms | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(videos).where(eq(videos.id, id)).limit(1);
  return rows.length > 0 ? enrichVideo(rows[0]) : undefined;
}

export async function createVideo(data: {
  pageId: number;
  title: string;
  scheduledAt: Date;
  platforms: Platform[];
  status?: VideoStatus;
  notes?: string;
}): Promise<VideoWithPlatforms> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(videos).values({
    pageId: data.pageId,
    title: data.title,
    scheduledAt: data.scheduledAt,
    platformsJson: serializePlatforms(data.platforms),
    status: data.status ?? "programado",
    notes: data.notes ?? null,
  });
  const insertId = (result as unknown as [{ insertId: number }])[0].insertId;
  const video = await getVideoById(insertId);
  if (!video) throw new Error("Failed to retrieve created video");
  return video;
}

export async function updateVideo(id: number, data: {
  title?: string;
  scheduledAt?: Date;
  platforms?: Platform[];
  status?: VideoStatus;
  notes?: string | null;
  pageId?: number;
}): Promise<VideoWithPlatforms | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const updateData: Record<string, unknown> = {};
  if (data.title !== undefined) updateData.title = data.title;
  if (data.scheduledAt !== undefined) updateData.scheduledAt = data.scheduledAt;
  if (data.platforms !== undefined) updateData.platformsJson = serializePlatforms(data.platforms);
  if (data.status !== undefined) updateData.status = data.status;
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.pageId !== undefined) updateData.pageId = data.pageId;
  if (Object.keys(updateData).length > 0) {
    await db.update(videos).set(updateData).where(eq(videos.id, id));
  }
  return getVideoById(id);
}

export async function deleteVideo(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(videos).where(eq(videos.id, id));
}

// ─── Estadísticas ─────────────────────────────────────────────────────────────

export type StockStatus = {
  pageId: number;
  pageName: string;
  alertThreshold: number;
  alertWindowDays: number;
  scheduledCount: number;
  isLow: boolean;
};

export async function getStockStatus(): Promise<StockStatus[]> {
  const db = await getDb();
  if (!db) return [];

  const allPages = await listPages();
  const now = new Date();

  const result: StockStatus[] = [];
  for (const page of allPages) {
    const windowEnd = new Date(now.getTime() + page.alertWindowDays * 24 * 60 * 60 * 1000);
    const scheduled = await db
      .select()
      .from(videos)
      .where(
        and(
          eq(videos.pageId, page.id),
          eq(videos.status, "programado"),
          gte(videos.scheduledAt, now),
          lte(videos.scheduledAt, windowEnd)
        )
      );
    result.push({
      pageId: page.id,
      pageName: page.name,
      alertThreshold: page.alertThreshold,
      alertWindowDays: page.alertWindowDays,
      scheduledCount: scheduled.length,
      isLow: scheduled.length < page.alertThreshold,
    });
  }
  return result;
}

export async function getStats() {
  const db = await getDb();
  if (!db) return { total: 0, byStatus: {}, byPlatform: {}, byPage: [] };

  const allVideos = await listVideos();
  const allPages = await listPages();

  const byStatus: Record<string, number> = { programado: 0, publicado: 0, pendiente: 0 };
  const byPlatform: Record<string, number> = { facebook: 0, youtube: 0, instagram: 0, tiktok: 0 };
  const byPageMap: Record<number, number> = {};

  for (const v of allVideos) {
    byStatus[v.status] = (byStatus[v.status] ?? 0) + 1;
    for (const p of v.platforms) {
      byPlatform[p] = (byPlatform[p] ?? 0) + 1;
    }
    byPageMap[v.pageId] = (byPageMap[v.pageId] ?? 0) + 1;
  }

  const byPage = allPages.map(p => ({
    pageId: p.id,
    pageName: p.name,
    total: byPageMap[p.id] ?? 0,
  }));

  return { total: allVideos.length, byStatus, byPlatform, byPage };
}
