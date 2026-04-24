import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlatformBadge, StatusBadge } from "@/components/PlatformBadge";
import { PLATFORMS, type Platform } from "../../../drizzle/schema";

const DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

export default function Calendar() {
  const today = new Date();
  const [currentDate, setCurrentDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [filterPage, setFilterPage] = useState<string>("all");
  const [filterPlatform, setFilterPlatform] = useState<string>("all");

  const { data: pages } = trpc.pages.list.useQuery();
  const { data: videos } = trpc.videos.list.useQuery({});

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  function prevMonth() { setCurrentDate(new Date(year, month - 1, 1)); }
  function nextMonth() { setCurrentDate(new Date(year, month + 1, 1)); }

  const filtered = useMemo(() => {
    if (!videos) return [];
    return videos.filter(v => {
      if (filterPage !== "all" && String(v.pageId) !== filterPage) return false;
      if (filterPlatform !== "all" && !v.platforms.includes(filterPlatform as Platform)) return false;
      return true;
    });
  }, [videos, filterPage, filterPlatform]);

  const videosByDay = useMemo(() => {
    const map: Record<number, typeof filtered> = {};
    for (const v of filtered) {
      const d = new Date(v.scheduledAt);
      if (d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate();
        if (!map[day]) map[day] = [];
        map[day].push(v);
      }
    }
    return map;
  }, [filtered, year, month]);

  const pageMap = Object.fromEntries((pages ?? []).map(p => [p.id, p.name]));

  // Días del grid (con padding inicial)
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const todayDay = today.getFullYear() === year && today.getMonth() === month ? today.getDate() : -1;

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Calendario</h1>
          <p className="text-sm text-muted-foreground mt-1">Vista mensual de tu contenido programado</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={filterPage} onValueChange={setFilterPage}>
            <SelectTrigger className="h-9 w-[160px] text-sm">
              <SelectValue placeholder="Todas las páginas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las páginas</SelectItem>
              {pages?.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterPlatform} onValueChange={setFilterPlatform}>
            <SelectTrigger className="h-9 w-[140px] text-sm">
              <SelectValue placeholder="Plataforma" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {PLATFORMS.map(p => <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Navegación de mes */}
      <div className="flex items-center justify-between rounded-xl border border-border/50 bg-card px-5 py-3">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={prevMonth}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h2 className="text-base font-semibold tracking-tight">
          {MONTHS[month]} {year}
        </h2>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={nextMonth}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Grid del calendario */}
      <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
        {/* Cabecera días */}
        <div className="grid grid-cols-7 border-b border-border/50">
          {DAYS.map(d => (
            <div key={d} className="py-2.5 text-center text-xs font-medium text-muted-foreground">
              {d}
            </div>
          ))}
        </div>

        {/* Celdas */}
        <div className="grid grid-cols-7">
          {cells.map((day, idx) => {
            const dayVideos = day ? (videosByDay[day] ?? []) : [];
            const isToday = day === todayDay;
            return (
              <div
                key={idx}
                className={`min-h-[90px] p-2 border-b border-r border-border/30 last:border-r-0 ${!day ? "bg-muted/20" : ""} ${idx % 7 === 6 ? "border-r-0" : ""}`}
              >
                {day && (
                  <>
                    <div className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-medium mb-1.5 ${isToday ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                      {day}
                    </div>
                    <div className="space-y-1">
                      {dayVideos.slice(0, 3).map(v => (
                        <div key={v.id} className="rounded-md bg-secondary px-1.5 py-1 text-[10px] leading-tight group relative">
                          <p className="font-medium truncate text-foreground">{v.title}</p>
                          <div className="flex gap-0.5 mt-0.5 flex-wrap">
                            {v.platforms.slice(0, 2).map(p => (
                              <span key={p} className="text-[9px] text-muted-foreground">{p.charAt(0).toUpperCase()}</span>
                            ))}
                            <StatusBadge status={v.status} />
                          </div>
                        </div>
                      ))}
                      {dayVideos.length > 3 && (
                        <p className="text-[10px] text-muted-foreground pl-1">+{dayVideos.length - 3} más</p>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Lista del mes */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-muted-foreground">
          Videos en {MONTHS[month]} ({filtered.filter(v => { const d = new Date(v.scheduledAt); return d.getFullYear() === year && d.getMonth() === month; }).length})
        </h3>
        {filtered
          .filter(v => { const d = new Date(v.scheduledAt); return d.getFullYear() === year && d.getMonth() === month; })
          .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
          .map(v => (
            <div key={v.id} className="flex items-center gap-4 rounded-xl border border-border/50 bg-card px-4 py-3">
              <div className="text-center shrink-0 w-10">
                <p className="text-lg font-semibold leading-none">{new Date(v.scheduledAt).getDate()}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{DAYS[new Date(v.scheduledAt).getDay()]}</p>
              </div>
              <div className="w-px h-8 bg-border/50 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium truncate">{v.title}</p>
                  <StatusBadge status={v.status} />
                </div>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className="text-xs text-muted-foreground">{pageMap[v.pageId] ?? `Página #${v.pageId}`}</span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(v.scheduledAt).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <div className="flex gap-1 flex-wrap">
                    {v.platforms.map(p => <PlatformBadge key={p} platform={p} />)}
                  </div>
                </div>
              </div>
            </div>
          ))}
        {filtered.filter(v => { const d = new Date(v.scheduledAt); return d.getFullYear() === year && d.getMonth() === month; }).length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted-foreground">
            <CalendarDays className="h-10 w-10 opacity-20" />
            <p className="text-sm">Sin videos programados en este mes</p>
          </div>
        )}
      </div>
    </div>
  );
}
