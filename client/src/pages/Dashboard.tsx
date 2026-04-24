import { trpc } from "@/lib/trpc";
import { AlertTriangle, FileVideo, Globe, TrendingUp, CheckCircle2, Clock, Calendar } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { PlatformBadge } from "@/components/PlatformBadge";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import type { Platform } from "../../../drizzle/schema";

const PLATFORM_COLORS: Record<Platform, string> = {
  facebook: "oklch(0.55 0.18 265)",
  youtube:  "oklch(0.55 0.22 25)",
  instagram:"oklch(0.55 0.18 320)",
  tiktok:   "oklch(0.50 0.01 260)",
};

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { data: stats, isLoading: statsLoading } = trpc.stats.overview.useQuery();
  const { data: stockStatus, isLoading: stockLoading } = trpc.stats.stockStatus.useQuery();
  const checkLowStock = trpc.notifications.checkLowStock.useMutation();

  const lowStockPages = stockStatus?.filter(s => s.isLow) ?? [];
  const totalScheduled = stats?.byStatus?.["programado"] ?? 0;
  const totalPublished = stats?.byStatus?.["publicado"] ?? 0;
  const totalPending  = stats?.byStatus?.["pendiente"] ?? 0;

  const platformData = stats ? Object.entries(stats.byPlatform).map(([name, count]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    key: name as Platform,
    count,
  })) : [];

  const pageData = stats?.byPage?.slice(0, 8) ?? [];

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">Vista general de tu contenido programado</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => checkLowStock.mutate()}
          disabled={checkLowStock.isPending}
          className="text-xs"
        >
          {checkLowStock.isPending ? "Verificando..." : "Verificar stock"}
        </Button>
      </div>

      {/* Alertas de stock bajo */}
      {!stockLoading && lowStockPages.length > 0 && (
        <div className="rounded-xl border border-[oklch(0.40_0.15_45)] bg-[oklch(0.16_0.05_45)] p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[oklch(0.78_0.18_45)] shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[oklch(0.90_0.10_45)]">
                {lowStockPages.length} página{lowStockPages.length > 1 ? "s" : ""} con stock bajo
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {lowStockPages.map(p => (
                  <span key={p.pageId} className="text-xs text-[oklch(0.75_0.15_45)] bg-[oklch(0.20_0.06_45)] px-2 py-1 rounded-md border border-[oklch(0.35_0.12_45)]">
                    {p.pageName}: {p.scheduledCount} video{p.scheduledCount !== 1 ? "s" : ""} en {p.alertWindowDays} días
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tarjetas de resumen */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<FileVideo className="h-4 w-4" />}
          label="Total videos"
          value={statsLoading ? "—" : String(stats?.total ?? 0)}
          color="text-primary"
        />
        <StatCard
          icon={<Calendar className="h-4 w-4" />}
          label="Programados"
          value={statsLoading ? "—" : String(totalScheduled)}
          color="text-[oklch(0.72_0.15_265)]"
        />
        <StatCard
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="Publicados"
          value={statsLoading ? "—" : String(totalPublished)}
          color="text-[oklch(0.72_0.18_160)]"
        />
        <StatCard
          icon={<Clock className="h-4 w-4" />}
          label="Pendientes"
          value={statsLoading ? "—" : String(totalPending)}
          color="text-[oklch(0.78_0.18_45)]"
        />
      </div>

      {/* Gráficas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Por plataforma */}
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Videos por plataforma</CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">Cargando...</div>
            ) : platformData.length === 0 ? (
              <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">Sin datos aún</div>
            ) : (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={platformData} barSize={28}>
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "oklch(0.55 0.015 260)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "oklch(0.55 0.015 260)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ background: "oklch(0.15 0.014 260)", border: "1px solid oklch(0.22 0.015 260)", borderRadius: "8px", fontSize: "12px" }}
                    cursor={{ fill: "oklch(0.20 0.012 260)" }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {platformData.map(entry => (
                      <Cell key={entry.key} fill={PLATFORM_COLORS[entry.key]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Por página */}
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Videos por página</CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">Cargando...</div>
            ) : pageData.length === 0 ? (
              <div className="h-40 flex flex-col items-center justify-center gap-3 text-muted-foreground text-sm">
                <Globe className="h-8 w-8 opacity-30" />
                <span>Crea tu primera página para comenzar</span>
                <Button size="sm" variant="outline" onClick={() => setLocation("/pages")}>Crear página</Button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={pageData} barSize={28}>
                  <XAxis dataKey="pageName" tick={{ fontSize: 10, fill: "oklch(0.55 0.015 260)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "oklch(0.55 0.015 260)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ background: "oklch(0.15 0.014 260)", border: "1px solid oklch(0.22 0.015 260)", borderRadius: "8px", fontSize: "12px" }}
                    cursor={{ fill: "oklch(0.20 0.012 260)" }}
                  />
                  <Bar dataKey="total" fill="oklch(0.55 0.18 265)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Stock por página */}
      {!stockLoading && (stockStatus?.length ?? 0) > 0 && (
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">Stock de contenido por página</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {stockStatus?.map(s => (
                <div key={s.pageId} className="flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm font-medium truncate">{s.pageName}</span>
                      <span className={`text-xs font-medium ${s.isLow ? "text-[oklch(0.78_0.18_45)]" : "text-[oklch(0.72_0.18_160)]"}`}>
                        {s.scheduledCount} / {s.alertThreshold} mín.
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${s.isLow ? "bg-[oklch(0.65_0.18_45)]" : "bg-[oklch(0.65_0.18_160)]"}`}
                        style={{ width: `${Math.min(100, (s.scheduledCount / Math.max(s.alertThreshold * 2, 1)) * 100)}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1">
                      Próximos {s.alertWindowDays} días
                      {s.isLow && <span className="text-[oklch(0.78_0.18_45)] ml-1">· Stock bajo</span>}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <Card className="border-border/50">
      <CardContent className="pt-5 pb-4">
        <div className="flex items-center gap-2 mb-3">
          <span className={color}>{icon}</span>
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
      </CardContent>
    </Card>
  );
}
