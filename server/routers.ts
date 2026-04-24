import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { notifyOwner } from "./_core/notification";
import {
  listPages,
  getPageById,
  createPage,
  updatePage,
  deletePage,
  listVideos,
  getVideoById,
  createVideo,
  updateVideo,
  deleteVideo,
  getStockStatus,
  getStats,
} from "./db";
import { PLATFORMS, VIDEO_STATUSES } from "../drizzle/schema";

const platformEnum = z.enum(PLATFORMS);
const statusEnum = z.enum(VIDEO_STATUSES);

// ─── Pages Router ─────────────────────────────────────────────────────────────

const pagesRouter = router({
  list: protectedProcedure.query(async () => {
    return listPages();
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const page = await getPageById(input.id);
      if (!page) throw new TRPCError({ code: "NOT_FOUND", message: "Página no encontrada" });
      return page;
    }),

  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(255),
      description: z.string().optional(),
      platforms: z.array(platformEnum).min(1),
      alertThreshold: z.number().int().min(1).max(100).optional(),
      alertWindowDays: z.number().int().min(1).max(90).optional(),
    }))
    .mutation(async ({ input }) => {
      return createPage(input);
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(255).optional(),
      description: z.string().nullable().optional(),
      platforms: z.array(platformEnum).min(1).optional(),
      alertThreshold: z.number().int().min(1).max(100).optional(),
      alertWindowDays: z.number().int().min(1).max(90).optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      const page = await updatePage(id, data);
      if (!page) throw new TRPCError({ code: "NOT_FOUND", message: "Página no encontrada" });
      return page;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await deletePage(input.id);
      return { success: true };
    }),
});

// ─── Videos Router ────────────────────────────────────────────────────────────

const videosRouter = router({
  list: protectedProcedure
    .input(z.object({
      pageId: z.number().optional(),
      platform: platformEnum.optional(),
      status: statusEnum.optional(),
      search: z.string().optional(),
      from: z.date().optional(),
      to: z.date().optional(),
    }).optional())
    .query(async ({ input }) => {
      return listVideos(input ?? {});
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const video = await getVideoById(input.id);
      if (!video) throw new TRPCError({ code: "NOT_FOUND", message: "Video no encontrado" });
      return video;
    }),

  create: protectedProcedure
    .input(z.object({
      pageId: z.number(),
      title: z.string().min(1).max(500),
      scheduledAt: z.date(),
      platforms: z.array(platformEnum).min(1),
      status: statusEnum.optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const video = await createVideo(input);
      // Verificar stock después de crear
      await checkAndNotifyLowStock(input.pageId);
      return video;
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      pageId: z.number().optional(),
      title: z.string().min(1).max(500).optional(),
      scheduledAt: z.date().optional(),
      platforms: z.array(platformEnum).min(1).optional(),
      status: statusEnum.optional(),
      notes: z.string().nullable().optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      const video = await updateVideo(id, data);
      if (!video) throw new TRPCError({ code: "NOT_FOUND", message: "Video no encontrado" });
      return video;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const video = await getVideoById(input.id);
      if (!video) throw new TRPCError({ code: "NOT_FOUND", message: "Video no encontrado" });
      await deleteVideo(input.id);
      // Verificar stock después de eliminar
      await checkAndNotifyLowStock(video.pageId);
      return { success: true };
    }),
});

// ─── Stats Router ─────────────────────────────────────────────────────────────

const statsRouter = router({
  overview: protectedProcedure.query(async () => {
    return getStats();
  }),

  stockStatus: protectedProcedure.query(async () => {
    return getStockStatus();
  }),
});

// ─── Notifications Router ─────────────────────────────────────────────────────

const notificationsRouter = router({
  checkLowStock: protectedProcedure.mutation(async () => {
    const stockItems = await getStockStatus();
    const lowItems = stockItems.filter(s => s.isLow);
    if (lowItems.length === 0) return { notified: false, lowPages: [] };

    const pageNames = lowItems.map(s =>
      `• ${s.pageName}: ${s.scheduledCount} video(s) en los próximos ${s.alertWindowDays} días (umbral: ${s.alertThreshold})`
    ).join("\n");

    await notifyOwner({
      title: `⚠️ Stock bajo de contenido (${lowItems.length} página${lowItems.length > 1 ? "s" : ""})`,
      content: `Las siguientes páginas tienen poco contenido programado:\n\n${pageNames}\n\nRevisa el panel de control para programar más videos.`,
    });

    return { notified: true, lowPages: lowItems };
  }),
});

// ─── Helper interno ───────────────────────────────────────────────────────────

async function checkAndNotifyLowStock(pageId: number) {
  try {
    const stockItems = await getStockStatus();
    const item = stockItems.find(s => s.pageId === pageId);
    if (item?.isLow) {
      await notifyOwner({
        title: `⚠️ Stock bajo: ${item.pageName}`,
        content: `La página "${item.pageName}" tiene solo ${item.scheduledCount} video(s) programado(s) en los próximos ${item.alertWindowDays} días. El umbral configurado es ${item.alertThreshold}.\n\nPrograma más contenido para evitar interrupciones.`,
      });
    }
  } catch (e) {
    console.error("[Notification] Failed to check low stock:", e);
  }
}

// ─── App Router ───────────────────────────────────────────────────────────────

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  pages: pagesRouter,
  videos: videosRouter,
  stats: statsRouter,
  notifications: notificationsRouter,
});

export type AppRouter = typeof appRouter;
