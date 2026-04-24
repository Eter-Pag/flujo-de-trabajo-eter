import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// Plataformas soportadas
export const PLATFORMS = ["facebook", "youtube", "instagram", "tiktok"] as const;
export type Platform = (typeof PLATFORMS)[number];

// Estados de video
export const VIDEO_STATUSES = ["programado", "publicado", "pendiente"] as const;
export type VideoStatus = (typeof VIDEO_STATUSES)[number];

// Tabla de páginas / canales
export const pages = mysqlTable("pages", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  /** JSON serializado de Platform[] — sin DEFAULT para compatibilidad TiDB */
  platformsJson: text("platformsJson").notNull(),
  /** Umbral de alerta: notificar cuando queden menos de X videos en los próximos días */
  alertThreshold: int("alertThreshold").notNull().default(3),
  /** Ventana de días para contar el stock */
  alertWindowDays: int("alertWindowDays").notNull().default(7),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Page = typeof pages.$inferSelect;
export type InsertPage = typeof pages.$inferInsert;

// Tabla de videos programados
export const videos = mysqlTable("videos", {
  id: int("id").autoincrement().primaryKey(),
  pageId: int("pageId")
    .notNull()
    .references(() => pages.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 500 }).notNull(),
  scheduledAt: timestamp("scheduledAt").notNull(),
  /** JSON serializado de Platform[] — sin DEFAULT para compatibilidad TiDB */
  platformsJson: text("platformsJson").notNull(),
  status: mysqlEnum("status", ["programado", "publicado", "pendiente"])
    .notNull()
    .default("programado"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Video = typeof videos.$inferSelect;
export type InsertVideo = typeof videos.$inferInsert;
