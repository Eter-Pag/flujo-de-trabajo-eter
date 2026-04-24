import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Globe, AlertTriangle, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { PlatformBadge } from "@/components/PlatformBadge";
import { PLATFORMS, type Platform } from "../../../drizzle/schema";

type PageForm = {
  name: string;
  description: string;
  platforms: Platform[];
  alertThreshold: number;
  alertWindowDays: number;
};

const defaultForm: PageForm = {
  name: "",
  description: "",
  platforms: [],
  alertThreshold: 3,
  alertWindowDays: 7,
};

export default function Pages() {
  const utils = trpc.useUtils();
  const { data: pages, isLoading } = trpc.pages.list.useQuery();
  const { data: stockStatus } = trpc.stats.stockStatus.useQuery();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<PageForm>(defaultForm);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const createPage = trpc.pages.create.useMutation({
    onSuccess: () => { utils.pages.list.invalidate(); utils.stats.stockStatus.invalidate(); toast.success("Página creada"); closeForm(); },
    onError: (e) => toast.error(e.message),
  });
  const updatePage = trpc.pages.update.useMutation({
    onSuccess: () => { utils.pages.list.invalidate(); utils.stats.stockStatus.invalidate(); toast.success("Página actualizada"); closeForm(); },
    onError: (e) => toast.error(e.message),
  });
  const deletePage = trpc.pages.delete.useMutation({
    onSuccess: () => { utils.pages.list.invalidate(); utils.stats.stockStatus.invalidate(); utils.stats.overview.invalidate(); toast.success("Página eliminada"); setDeleteId(null); },
    onError: (e) => toast.error(e.message),
  });

  function openCreate() { setForm(defaultForm); setEditingId(null); setShowForm(true); }
  function openEdit(page: typeof pages extends (infer T)[] | undefined ? T : never) {
    if (!page) return;
    setForm({
      name: page.name,
      description: page.description ?? "",
      platforms: page.platforms,
      alertThreshold: page.alertThreshold,
      alertWindowDays: page.alertWindowDays,
    });
    setEditingId(page.id);
    setShowForm(true);
  }
  function closeForm() { setShowForm(false); setEditingId(null); setForm(defaultForm); }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.platforms.length === 0) { toast.error("Selecciona al menos una plataforma"); return; }
    if (editingId !== null) {
      updatePage.mutate({ id: editingId, ...form });
    } else {
      createPage.mutate(form);
    }
  }

  function togglePlatform(p: Platform) {
    setForm(f => ({
      ...f,
      platforms: f.platforms.includes(p) ? f.platforms.filter(x => x !== p) : [...f.platforms, p],
    }));
  }

  const stockMap = Object.fromEntries((stockStatus ?? []).map(s => [s.pageId, s]));

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Páginas</h1>
          <p className="text-sm text-muted-foreground mt-1">Gestiona tus canales y páginas en redes sociales</p>
        </div>
        <Button size="sm" onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" /> Nueva página
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3].map(i => <div key={i} className="h-48 rounded-xl bg-card animate-pulse border border-border/50" />)}
        </div>
      ) : !pages || pages.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 text-muted-foreground">
          <Globe className="h-12 w-12 opacity-20" />
          <p className="text-sm">No hay páginas creadas aún</p>
          <Button size="sm" onClick={openCreate} variant="outline">Crear primera página</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pages.map(page => {
            const stock = stockMap[page.id];
            const isLow = stock?.isLow ?? false;
            return (
              <Card key={page.id} className={`border-border/50 transition-all hover:border-border ${isLow ? "border-[oklch(0.40_0.15_45)]/60" : ""}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base font-semibold truncate">{page.name}</CardTitle>
                      {page.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{page.description}</p>
                      )}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => openEdit(page)} className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => setDeleteId(page.id)} className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {page.platforms.map(p => <PlatformBadge key={p} platform={p} />)}
                  </div>
                  {stock && (
                    <div className={`flex items-center gap-2 rounded-lg px-3 py-2 ${isLow ? "bg-[oklch(0.16_0.05_45)] border border-[oklch(0.35_0.12_45)]" : "bg-secondary"}`}>
                      {isLow && <AlertTriangle className="h-3.5 w-3.5 text-[oklch(0.78_0.18_45)] shrink-0" />}
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-medium ${isLow ? "text-[oklch(0.88_0.12_45)]" : "text-foreground"}`}>
                          {stock.scheduledCount} video{stock.scheduledCount !== 1 ? "s" : ""} en {stock.alertWindowDays} días
                        </p>
                        {isLow && <p className="text-[10px] text-[oklch(0.70_0.15_45)]">Stock bajo (mín. {stock.alertThreshold})</p>}
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    <Settings2 className="h-3 w-3" />
                    Alerta: &lt;{page.alertThreshold} videos en {page.alertWindowDays} días
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Formulario crear/editar */}
      <Dialog open={showForm} onOpenChange={v => { if (!v) closeForm(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId ? "Editar página" : "Nueva página"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Nombre *</Label>
              <Input id="name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ej: Eter Oficial" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="desc">Descripción</Label>
              <Input id="desc" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Descripción opcional" />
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
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="threshold">Umbral de alerta</Label>
                <Input id="threshold" type="number" min={1} max={100} value={form.alertThreshold} onChange={e => setForm(f => ({ ...f, alertThreshold: Number(e.target.value) }))} />
                <p className="text-[10px] text-muted-foreground">Mínimo de videos</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="window">Ventana (días)</Label>
                <Input id="window" type="number" min={1} max={90} value={form.alertWindowDays} onChange={e => setForm(f => ({ ...f, alertWindowDays: Number(e.target.value) }))} />
                <p className="text-[10px] text-muted-foreground">Próximos N días</p>
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={closeForm}>Cancelar</Button>
              <Button type="submit" disabled={createPage.isPending || updatePage.isPending}>
                {editingId ? "Guardar cambios" : "Crear página"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmar eliminación */}
      <Dialog open={deleteId !== null} onOpenChange={v => { if (!v) setDeleteId(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Eliminar página</DialogTitle>
            <DialogDescription>
              Esta acción eliminará la página y todos sus videos programados. No se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => deleteId && deletePage.mutate({ id: deleteId })} disabled={deletePage.isPending}>
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
