import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Plus, Search, Pencil, Trash2, FileVideo, Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { PlatformBadge, StatusBadge } from "@/components/PlatformBadge";
import { PLATFORMS, VIDEO_STATUSES, type Platform, type VideoStatus } from "../../../drizzle/schema";

type VideoForm = {
  pageId: number | "";
  title: string;
  scheduledAt: string;
  platforms: Platform[];
  status: VideoStatus;
  notes: string;
};

const defaultForm: VideoForm = {
  pageId: "",
  title: "",
  scheduledAt: "",
  platforms: [],
  status: "programado",
  notes: "",
};

export default function Videos() {
  const utils = trpc.useUtils();
  const { data: pages } = trpc.pages.list.useQuery();
  const { data: videos, isLoading } = trpc.videos.list.useQuery({});

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<VideoForm>(defaultForm);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [confirmSave, setConfirmSave] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<null | Parameters<typeof updateVideo.mutate>[0]>(null);

  // Filtros
  const [filterPage, setFilterPage] = useState<string>("all");
  const [filterPlatform, setFilterPlatform] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [search, setSearch] = useState("");

  const createVideo = trpc.videos.create.useMutation({
    onSuccess: () => { utils.videos.list.invalidate(); utils.stats.overview.invalidate(); utils.stats.stockStatus.invalidate(); toast.success("Video programado"); closeForm(); },
    onError: (e) => toast.error(e.message),
  });
  const updateVideo = trpc.videos.update.useMutation({
    onSuccess: () => { utils.videos.list.invalidate(); utils.stats.overview.invalidate(); utils.stats.stockStatus.invalidate(); toast.success("Video actualizado"); closeForm(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteVideo = trpc.videos.delete.useMutation({
    onSuccess: () => { utils.videos.list.invalidate(); utils.stats.overview.invalidate(); utils.stats.stockStatus.invalidate(); toast.success("Video eliminado"); setDeleteId(null); },
    onError: (e) => toast.error(e.message),
  });

  function openCreate() { setForm(defaultForm); setEditingId(null); setShowForm(true); }
  function openEdit(v: NonNullable<typeof videos>[number]) {
    setForm({
      pageId: v.pageId,
      title: v.title,
      scheduledAt: new Date(v.scheduledAt).toISOString().slice(0, 16),
      platforms: v.platforms,
      status: v.status,
      notes: v.notes ?? "",
    });
    setEditingId(v.id);
    setShowForm(true);
  }
  function closeForm() { setShowForm(false); setEditingId(null); setForm(defaultForm); }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.pageId) { toast.error("Selecciona una página"); return; }
    if (form.platforms.length === 0) { toast.error("Selecciona al menos una plataforma"); return; }
    if (!form.scheduledAt) { toast.error("Ingresa la fecha de publicación"); return; }
    const payload = {
      pageId: Number(form.pageId),
      title: form.title,
      scheduledAt: new Date(form.scheduledAt),
      platforms: form.platforms,
      status: form.status,
      notes: form.notes || undefined,
    };
    if (editingId !== null) {
      // Pedir confirmación antes de guardar edición
      setPendingPayload({ id: editingId, ...payload });
      setConfirmSave(true);
    } else {
      createVideo.mutate(payload);
    }
  }

  function confirmEdit() {
    if (pendingPayload) updateVideo.mutate(pendingPayload);
    setConfirmSave(false);
    setPendingPayload(null);
  }

  function togglePlatform(p: Platform) {
    setForm(f => ({
      ...f,
      platforms: f.platforms.includes(p) ? f.platforms.filter(x => x !== p) : [...f.platforms, p],
    }));
  }

  const filtered = useMemo(() => {
    if (!videos) return [];
    return videos.filter(v => {
      if (filterPage !== "all" && String(v.pageId) !== filterPage) return false;
      if (filterPlatform !== "all" && !v.platforms.includes(filterPlatform as Platform)) return false;
      if (filterStatus !== "all" && v.status !== filterStatus) return false;
      if (search && !v.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterFrom && new Date(v.scheduledAt) < new Date(filterFrom)) return false;
      if (filterTo && new Date(v.scheduledAt) > new Date(filterTo + "T23:59:59")) return false;
      return true;
    });
  }, [videos, filterPage, filterPlatform, filterStatus, search, filterFrom, filterTo]);

  const hasFilters = filterPage !== "all" || filterPlatform !== "all" || filterStatus !== "all" || search || filterFrom || filterTo;
  const pageMap = Object.fromEntries((pages ?? []).map(p => [p.id, p.name]));

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Videos</h1>
          <p className="text-sm text-muted-foreground mt-1">Programa y gestiona tu contenido</p>
        </div>
        <Button size="sm" onClick={openCreate} className="gap-2" disabled={!pages?.length}>
          <Plus className="h-4 w-4" /> Nuevo video
        </Button>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por título..." className="pl-9 h-9 text-sm" />
        </div>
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
          <SelectTrigger className="h-9 w-[150px] text-sm">
            <SelectValue placeholder="Plataforma" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            {PLATFORMS.map(p => <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="h-9 w-[140px] text-sm">
            <SelectValue placeholder="Estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {VIDEO_STATUSES.map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)} className="h-9 w-[140px] text-sm" title="Desde" />
          <span className="text-xs text-muted-foreground">–</span>
          <Input type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)} className="h-9 w-[140px] text-sm" title="Hasta" />
        </div>
        {hasFilters && (
          <Button variant="ghost" size="sm" className="h-9 gap-1.5 text-muted-foreground" onClick={() => { setFilterPage("all"); setFilterPlatform("all"); setFilterStatus("all"); setSearch(""); setFilterFrom(""); setFilterTo(""); }}>
            <X className="h-3.5 w-3.5" /> Limpiar
          </Button>
        )}
      </div>

      {/* Contador */}
      <p className="text-xs text-muted-foreground">
        {filtered.length} video{filtered.length !== 1 ? "s" : ""}
        {hasFilters ? " (filtrados)" : ""}
      </p>

      {/* Lista */}
      {isLoading ? (
        <div className="space-y-2">
          {[1,2,3,4].map(i => <div key={i} className="h-16 rounded-xl bg-card animate-pulse border border-border/50" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 text-muted-foreground">
          <FileVideo className="h-12 w-12 opacity-20" />
          <p className="text-sm">{hasFilters ? "Sin resultados para los filtros aplicados" : "No hay videos programados aún"}</p>
          {!hasFilters && pages?.length === 0 && <p className="text-xs">Primero crea una página</p>}
          {!hasFilters && (pages?.length ?? 0) > 0 && <Button size="sm" variant="outline" onClick={openCreate}>Programar primer video</Button>}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(v => (
            <div key={v.id} className="flex items-center gap-4 rounded-xl border border-border/50 bg-card px-4 py-3 hover:border-border transition-all">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium truncate">{v.title}</p>
                  <StatusBadge status={v.status} />
                </div>
                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                  <span className="text-xs text-muted-foreground">
                    {pageMap[v.pageId] ?? `Página #${v.pageId}`}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(v.scheduledAt).toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <div className="flex gap-1 flex-wrap">
                    {v.platforms.map(p => <PlatformBadge key={p} platform={p} />)}
                  </div>
                </div>
                {v.notes && <p className="text-[11px] text-muted-foreground mt-1 italic truncate">{v.notes}</p>}
              </div>
              <div className="flex gap-1 shrink-0">
                <button onClick={() => openEdit(v)} className="h-8 w-8 flex items-center justify-center rounded-md hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => setDeleteId(v.id)} className="h-8 w-8 flex items-center justify-center rounded-md hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Formulario */}
      <Dialog open={showForm} onOpenChange={v => { if (!v) closeForm(); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Editar video" : "Nuevo video"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Página *</Label>
              <Select value={String(form.pageId)} onValueChange={v => setForm(f => ({ ...f, pageId: Number(v) }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona una página" />
                </SelectTrigger>
                <SelectContent>
                  {pages?.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vtitle">Título *</Label>
              <Input id="vtitle" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Título del video" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="vdate">Fecha de publicación *</Label>
                <Input id="vdate" type="datetime-local" value={form.scheduledAt} onChange={e => setForm(f => ({ ...f, scheduledAt: e.target.value }))} required />
              </div>
              <div className="space-y-1.5">
                <Label>Estado</Label>
                <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as VideoStatus }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VIDEO_STATUSES.map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Plataformas *</Label>
              <div className="grid grid-cols-2 gap-2">
                {PLATFORMS.map(p => (
                  <label key={p} className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 cursor-pointer transition-all ${form.platforms.includes(p) ? "border-primary bg-primary/10" : "border-border hover:border-border/80"}`}>
                    <Checkbox checked={form.platforms.includes(p)} onCheckedChange={() => togglePlatform(p)} />
                    <PlatformBadge platform={p} size="md" />
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vnotes">Notas</Label>
              <Input id="vnotes" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Notas opcionales" />
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={closeForm}>Cancelar</Button>
              <Button type="submit" disabled={createVideo.isPending || updateVideo.isPending}>
                {editingId ? "Guardar cambios" : "Programar video"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmar edición */}
      <Dialog open={confirmSave} onOpenChange={v => { if (!v) { setConfirmSave(false); setPendingPayload(null); } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirmar cambios</DialogTitle>
            <DialogDescription>¿Deseas guardar los cambios realizados en este video?</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setConfirmSave(false); setPendingPayload(null); }}>Cancelar</Button>
            <Button onClick={confirmEdit} disabled={updateVideo.isPending}>Guardar cambios</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmar eliminación */}
      <Dialog open={deleteId !== null} onOpenChange={v => { if (!v) setDeleteId(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Eliminar video</DialogTitle>
            <DialogDescription>Esta acción no se puede deshacer.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => deleteId && deleteVideo.mutate({ id: deleteId })} disabled={deleteVideo.isPending}>
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
