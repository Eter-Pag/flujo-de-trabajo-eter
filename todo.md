# Eter - Control de Contenido · TODO

## Base de datos y backend
- [x] Tabla `pages` (id, name, description, platforms, alertThreshold, createdAt)
- [x] Tabla `videos` (id, pageId, title, scheduledAt, platforms, status, notes, createdAt)
- [x] Migración SQL generada y aplicada
- [x] Helpers de consulta en server/db.ts (CRUD páginas, CRUD videos, stats)
- [x] Procedimientos tRPC: pages.list, pages.create, pages.update, pages.delete
- [x] Procedimientos tRPC: videos.list, videos.create, videos.update, videos.delete
- [x] Procedimientos tRPC: videos.listByPage, videos.listByPlatform, videos.search
- [x] Procedimientos tRPC: stats.overview (totales por plataforma y por página)
- [x] Lógica de detección de stock bajo (< threshold en próximos días)
- [x] Notificación in-app al owner cuando stock bajo (notifyOwner)
- [x] Procedimiento tRPC: notifications.checkLowStock

## Frontend
- [x] Diseño global: paleta oscura elegante, tipografía refinada, tokens CSS
- [x] DashboardLayout con sidebar: Dashboard, Páginas, Videos, Calendario
- [x] Página: Dashboard con tarjetas de resumen y gráficas (recharts)
- [x] Página: Gestión de páginas (lista, crear, editar, eliminar con confirmación)
- [x] Página: Programación de videos (formulario, lista con filtros)
- [x] Página: Calendario de videos programados
- [x] Componente: Indicador visual de stock bajo por página
- [x] Componente: Badges de plataforma (Facebook, YouTube, Instagram, TikTok)
- [x] Filtros: por página, plataforma, fecha, estado (programado/publicado/pendiente)
- [x] Búsqueda de videos por título
- [x] Edición inline de videos con confirmación
- [x] Eliminación de videos con diálogo de confirmación
- [x] Alertas visuales en dashboard cuando stock bajo
- [x] Configuración de umbral por página (editable)

## Pendientes menores
- [ ] Filtro por rango de fechas en vista de Videos
- [ ] Confirmación explícita antes de guardar edición de video

## Calidad
- [x] Tests vitest para procedimientos principales (12 tests pasando)
- [x] Checkpoint final guardado
