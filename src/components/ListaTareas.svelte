<script lang="ts">
  import { busquedaGlobal } from "../stores/busqueda";
  import DataTableTareas from "./DataTableTareas.svelte";
  import ModalEditarTarea from "./ModalEditarTarea.svelte";
  import { Toaster, toast } from "./ui/sonner";
  import {
    LISTA_COMERCIALES,
    LISTA_ESTADOS,
    LISTA_AREAS,
    ESTADOS_ESTILOS,
    TIPOS_ENTREGA,
    obtenerLogisticaTarea,
  } from "../utils/constants";
  import {
    Monitor, Layers, PenTool, Zap, Shirt, Palette,
    AlertTriangle, FileText, Store, Car, Truck, Printer,
  } from "lucide-svelte";
  import { Card, CardContent } from "./ui/card";

  export let workspace: string = "produccion";
  export let tareas: Array<any> = [];

  const listaComerciales = LISTA_COMERCIALES;
  const listaEstados = LISTA_ESTADOS;
  const listaAreas = LISTA_AREAS;

  const configuracionAreas = [
    { id: "Digital",  nombre: "Digital",  icon: Monitor, colorBg: "bg-blue-50/60",    colorTexto: "text-blue-600",    colorBorde: "border-blue-100",    darkBg: "dark:bg-blue-500/10",    darkTexto: "dark:text-blue-400",    darkBorde: "dark:border-blue-500/20" },
    { id: "Offset",   nombre: "Offset",   icon: Layers,  colorBg: "bg-emerald-50/60", colorTexto: "text-emerald-600", colorBorde: "border-emerald-100", darkBg: "dark:bg-emerald-500/10", darkTexto: "dark:text-emerald-400", darkBorde: "dark:border-emerald-500/20" },
    { id: "Plotter",  nombre: "Plotter",  icon: PenTool, colorBg: "bg-amber-50/60",   colorTexto: "text-amber-600",   colorBorde: "border-amber-100",   darkBg: "dark:bg-amber-500/10",   darkTexto: "dark:text-amber-400",   darkBorde: "dark:border-amber-500/20" },
    { id: "OPX",      nombre: "OPX",      icon: Zap,     colorBg: "bg-purple-50/60",  colorTexto: "text-purple-600",  colorBorde: "border-purple-100",  darkBg: "dark:bg-purple-500/10",  darkTexto: "dark:text-purple-400",  darkBorde: "dark:border-purple-500/20" },
    { id: "DTF",      nombre: "DTF",      icon: Shirt,   colorBg: "bg-rose-50/60",    colorTexto: "text-rose-600",    colorBorde: "border-rose-100",    darkBg: "dark:bg-rose-500/10",    darkTexto: "dark:text-rose-400",    darkBorde: "dark:border-rose-500/20" },
    { id: "Mimaki",   nombre: "Mimaki",   icon: Palette, colorBg: "bg-cyan-50/60",    colorTexto: "text-cyan-600",    colorBorde: "border-cyan-100",    darkBg: "dark:bg-cyan-500/10",    darkTexto: "dark:text-cyan-400",    darkBorde: "dark:border-cyan-500/20" },
  ];

  let modalEditarAbierto = false;
  let tareaEnEdicion: any = null;
  let modalEliminarAbierto = false;
  let numParteAEliminar: number | string | null = null;

  async function actualizarEstadoRapido(numParte: number | string, nuevoEstado: string) {
    const itemTarget = tareas.find((t) => String(t.numParte) === String(numParte));
    if (!itemTarget || itemTarget.estado === nuevoEstado) return;

    const estadoPrevio = itemTarget.estado;
    tareas = tareas.map((t) =>
      String(t.numParte) === String(numParte) ? { ...t, estado: nuevoEstado } : t,
    );

    try {
      const res = await fetch("/api/actualizar-tarea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: itemTarget.numParte,
          numParte: itemTarget.numParte,
          workspaceId: workspace,
          estado: nuevoEstado,
        }),
      });
      if (res.ok) {
        toast.success(`Parte #${numParte} actualizado a "${nuevoEstado}"`);
      } else {
        tareas = tareas.map((t) =>
          String(t.numParte) === String(numParte) ? { ...t, estado: estadoPrevio } : t,
        );
        toast.error("Error al actualizar el estado");
      }
    } catch (e) {
      tareas = tareas.map((t) =>
        String(t.numParte) === String(numParte) ? { ...t, estado: estadoPrevio } : t,
      );
      toast.error("Error de conexión al actualizar el estado");
    }
  }

  async function actualizarPrioridadRapida(numParte: number | string, nuevaPrioridad: string) {
    const itemTarget = tareas.find((t) => String(t.numParte) === String(numParte));
    if (!itemTarget || itemTarget.prioridad === nuevaPrioridad) return;

    const previa = itemTarget.prioridad;
    tareas = tareas.map((t) =>
      String(t.numParte) === String(numParte) ? { ...t, prioridad: nuevaPrioridad } : t,
    );

    try {
      const res = await fetch("/api/actualizar-tarea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: itemTarget.numParte,
          numParte: itemTarget.numParte,
          workspaceId: workspace,
          prioridad: nuevaPrioridad,
        }),
      });
      if (res.ok) {
        toast.success(`Prioridad de #${numParte} cambiada a ${nuevaPrioridad}`);
      } else {
        tareas = tareas.map((t) =>
          String(t.numParte) === String(numParte) ? { ...t, prioridad: previa } : t,
        );
        toast.error("No se pudo actualizar la prioridad");
      }
    } catch {
      tareas = tareas.map((t) =>
        String(t.numParte) === String(numParte) ? { ...t, prioridad: previa } : t,
      );
      toast.error("Error de conexión al cambiar prioridad");
    }
  }

  async function actualizarEntregaRapida(numParte: number | string, nuevoTipo: string) {
    const itemTarget = tareas.find((t) => String(t.numParte) === String(numParte));
    if (!itemTarget) return;

    const logPrev = obtenerLogisticaTarea(itemTarget.acabadosJson);
    if (logPrev.tipoEntrega === nuevoTipo) return;

    const acabadosPrevios = itemTarget.acabadosJson;
    let nuevoAcabadosJson = acabadosPrevios;
    try {
      const parsed = acabadosPrevios ? JSON.parse(acabadosPrevios) : {};
      parsed._logistica = { ...(parsed._logistica || {}), tipoEntrega: nuevoTipo };
      nuevoAcabadosJson = JSON.stringify(parsed);
    } catch {}

    tareas = tareas.map((t) =>
      String(t.numParte) === String(numParte) ? { ...t, acabadosJson: nuevoAcabadosJson } : t,
    );

    const etiqueta = TIPOS_ENTREGA.find((e) => e.id === nuevoTipo)?.label || nuevoTipo;

    try {
      const res = await fetch("/api/actualizar-tarea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: itemTarget.numParte,
          numParte: itemTarget.numParte,
          workspaceId: workspace,
          tipoEntrega: nuevoTipo,
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.acabadosJson) {
          tareas = tareas.map((t) =>
            String(t.numParte) === String(numParte) ? { ...t, acabadosJson: data.acabadosJson } : t,
          );
        }
        toast.success(`Entrega de #${numParte} cambiada a "${etiqueta}"`);
      } else {
        tareas = tareas.map((t) =>
          String(t.numParte) === String(numParte) ? { ...t, acabadosJson: acabadosPrevios } : t,
        );
        toast.error("No se pudo actualizar el tipo de entrega");
      }
    } catch {
      tareas = tareas.map((t) =>
        String(t.numParte) === String(numParte) ? { ...t, acabadosJson: acabadosPrevios } : t,
      );
      toast.error("Error de conexión al cambiar el tipo de entrega");
    }
  }

  $: activosTaller = tareas.filter(
    (t) => t.estado !== "Terminado" && obtenerLogisticaTarea(t.acabadosJson).tipoEntrega === "taller",
  ).length;
  $: activosReparto = tareas.filter(
    (t) => t.estado !== "Terminado" && obtenerLogisticaTarea(t.acabadosJson).tipoEntrega === "reparto",
  ).length;
  $: activosEnvio = tareas.filter(
    (t) => t.estado !== "Terminado" && obtenerLogisticaTarea(t.acabadosJson).tipoEntrega === "envio",
  ).length;

  function abrirModalEditar(tarea: any) {
    tareaEnEdicion = { ...tarea };
    modalEditarAbierto = true;
  }

  function onTareaGuardada(tareaActualizada: any) {
    tareas = tareas.map((t) =>
      String(t.numParte) === String(tareaActualizada.numParte)
        ? { ...t, ...tareaActualizada }
        : t,
    );
    tareaEnEdicion = null;
  }

  function abrirModalEliminar(numParte: number | string) {
    numParteAEliminar = numParte;
    modalEliminarAbierto = true;
  }

  async function confirmarEliminar() {
    const objetivoAEliminar = numParteAEliminar;
    tareas = tareas.filter((t) => String(t.numParte) !== String(objetivoAEliminar));
    modalEliminarAbierto = false;
    numParteAEliminar = null;

    try {
      const res = await fetch("/api/eliminar-tarea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ numParte: objetivoAEliminar, workspaceId: workspace }),
      });
      if (res.ok) {
        toast.success(`Parte #${objetivoAEliminar} eliminado`);
      }
    } catch (e) {
      console.error("Error al eliminar en Astro DB", e);
    }
  }

  function escaparHtml(str: string): string {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function exportarListadoAreaPDF(areaId: string) {
    const tareasPendientesArea = tareas.filter(
      (t) =>
        (t.area || "").toUpperCase().split("/").map((s: string) => s.trim()).includes(areaId.toUpperCase()) &&
        t.estado !== "Terminado",
    );
    if (tareasPendientesArea.length === 0) {
      toast.info(`No hay tareas pendientes asignadas a ${areaId}.`);
      return;
    }
    const tareasOrdenadas = [...tareasPendientesArea].sort(
      (a, b) => String(a.fechaSalida || "").localeCompare(String(b.fechaSalida || "")),
    );
    const ventanaPDF = window.open("", "_blank");
    if (!ventanaPDF) return;

    const fechaHoy = new Date().toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const horaHoy = new Date().toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const tablaFilas = tareasOrdenadas
      .map(
        (t) => `
      <tr>
        <td class="bold-text">#${escaparHtml(String(t.numParte))}</td>
        <td>
          <div class="bold-text">${escaparHtml((t.descripcionGeneral || "").toUpperCase())}</div>
          <div style="font-size:9px; margin-top:3px;">CLIENTE: ${escaparHtml((t.cliente || "").toUpperCase())}${t.prioridad === "Urgente" ? " · [URGENTE]" : ""}</div>
        </td>
        <td class="bold-text">${escaparHtml(t.fechaSalida)}</td>
      </tr>
    `,
      )
      .join("");

    ventanaPDF.document.write(`
      <html>
        <head>
          <title>JOB_LIST_${escaparHtml(areaId.toUpperCase())}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
            @page { size: A4 vertical; margin: 20mm; }
            body { font-family: 'Inter', sans-serif; color: #000000; background: #ffffff; margin: 0; padding: 0; font-size: 11px; line-height: 1.4; }
            .header-block { width: 100%; border-bottom: 2px solid #000000; padding-bottom: 12px; margin-bottom: 25px; }
            .title-main { font-size: 15px; font-weight: 700; text-transform: uppercase; display: flex; align-items: center; gap: 8px; }
            table { width: 100%; border-collapse: collapse; }
            th { padding: 8px 4px; font-size: 10px; font-weight: 700; text-transform: uppercase; border-bottom: 2px solid #000000; text-align: left; }
            td { padding: 12px 4px; border-bottom: 1px dashed #000000; vertical-align: top; }
            .bold-text { font-weight: 700; }
          </style>
        </head>
        <body>
          <div class="header-block">
            <div class="title-main">
              <span>Tolkio Organizer — Hoja de Producción: ${escaparHtml(areaId.toUpperCase())}</span>
            </div>
            <div style="font-size:10px; margin-top:5px;">EMISIÓN: ${fechaHoy} - ${horaHoy} | TAREAS ACTIVAS</div>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width:15%">Nº PARTE</th>
                <th style="width:65%">DESCRIPCIÓN</th>
                <th style="width:20%">F. SALIDA</th>
              </tr>
            </thead>
            <tbody>
              ${tablaFilas}
            </tbody>
          </table>
          <script>
            window.onload = function() { window.print(); setTimeout(function() { window.close(); }, 300); };
          <\/script>
        </body>
      </html>
    `);
    ventanaPDF.document.close();
  }

  $: totalTareasGlobal = tareas.length;
  $: completadas = tareas.filter((t) => t.estado === "Terminado").length;
  $: porcentajeEficiencia =
    totalTareasGlobal > 0 ? Math.round((completadas / totalTareasGlobal) * 100) : 0;
  $: contarIncompletasPorArea = (areaId: string) =>
    tareas.filter(
      (t) =>
        (t.area || "").toUpperCase().split("/").map((s: string) => s.trim()).includes(areaId.toUpperCase()) &&
        t.estado !== "Terminado",
    ).length;
  $: contarCompletadasPorArea = (areaId: string) =>
    tareas.filter(
      (t) =>
        (t.area || "").toUpperCase().split("/").map((s: string) => s.trim()).includes(areaId.toUpperCase()) &&
        t.estado === "Terminado",
    ).length;
</script>

<div class="w-full font-sans flex flex-col h-full space-y-6">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-shrink-0">
    <div>
      <div class="flex items-center gap-3 flex-wrap">
        <h1 class="text-3xl font-semibold text-foreground tracking-tight">
          Listado de partes
        </h1>
        <span class="bg-muted text-foreground text-[11px] font-semibold px-2.5 py-1 rounded-full border border-border">
          {porcentajeEficiencia}% Eficiencia
        </span>
      </div>
      <p class="text-xs font-medium text-muted-foreground mt-1">
        Control diario de órdenes, fechas de salida y prioridades en Tolkio Organizer.
      </p>
    </div>

    <a
      href="/w/{workspace}/nueva-tarea"
      class="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-all shadow-xs no-underline self-start sm:self-auto"
    >
      <span>+ Nuevo parte</span>
    </a>
  </div>

  <DataTableTareas
    {tareas}
    {workspace}
    busquedaGlobal={$busquedaGlobal}
    {listaEstados}
    coloresTextoEstado={ESTADOS_ESTILOS}
    onEditarTarea={abrirModalEditar}
    onEliminarTarea={abrirModalEliminar}
    onActualizarEstadoRapido={actualizarEstadoRapido}
    onActualizarPrioridadRapida={actualizarPrioridadRapida}
    onActualizarEntregaRapida={actualizarEntregaRapida}
  />

  <!-- Fila de Tarjetas de Área y Resumen -->
  <div class="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3 w-full flex-shrink-0">
    {#each configuracionAreas as area}
      {@const activas = contarIncompletasPorArea(area.id)}
      {@const listas = contarCompletadasPorArea(area.id)}
      <Card class="w-full border border-border bg-card rounded-2xl shadow-none transition-all hover:border-foreground/20">
        <CardContent class="p-3.5 flex flex-col justify-between h-full gap-2">
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] font-semibold uppercase tracking-wider truncate {area.colorTexto} {area.darkTexto}">
              {area.nombre}
            </span>
            {#if activas > 0}
              <span class="text-[9px] font-bold px-1.5 py-0.5 rounded-md {area.colorBg} {area.colorTexto} {area.colorBorde} {area.darkBg} {area.darkTexto} {area.darkBorde} border">
                {activas}
              </span>
            {:else}
              <span class="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground">
                0
              </span>
            {/if}
          </div>

          <div>
            <div class="flex items-baseline gap-1">
              <span class="text-xl font-semibold text-foreground leading-none">
                {activas.toString().padStart(2, "0")}
              </span>
              <span class="text-[9px] font-medium text-muted-foreground">
                activas
              </span>
            </div>
            <span class="text-[10px] font-medium text-muted-foreground block mt-0.5">
              ✓ {listas.toString().padStart(2, "0")} listas
            </span>
          </div>

          <button
            type="button"
            onclick={() => exportarListadoAreaPDF(area.id)}
            disabled={activas === 0}
            class="w-full inline-flex items-center justify-center gap-1 text-[10px] font-semibold py-1 rounded-lg border transition-all
              {activas > 0
                ? 'border-border bg-muted/60 text-foreground hover:bg-primary hover:text-primary-foreground cursor-pointer'
                : 'border-transparent bg-muted/30 text-muted-foreground/40 cursor-not-allowed opacity-50'}"
          >
            <FileText size={11} strokeWidth={2} />
            PDF
          </button>
        </CardContent>
      </Card>
    {/each}

    <!-- Tarjeta negra reutilizada: Hojas Imprimibles de Entregas y Reparto -->
    <Card class="w-full border border-border bg-primary text-primary-foreground rounded-2xl shadow-none">
      <CardContent class="p-3 flex flex-col justify-between h-full gap-1.5">
        <div class="flex items-center justify-between">
          <span class="text-[9px] font-bold opacity-80 uppercase tracking-wider flex items-center gap-1">
            <Printer size={10} /> Entregas A4
          </span>
        </div>
        <div class="flex flex-col gap-1">
          <a
            href="/w/{workspace}/entregas/print?tipo=taller"
            target="_blank"
            title="Imprimir listado de recogidas en taller / almacén"
            class="w-full flex items-center justify-between px-2 py-1 rounded-lg bg-primary-foreground/10 hover:bg-primary-foreground/20 text-primary-foreground text-[10px] font-semibold transition-colors no-underline"
          >
            <span class="inline-flex items-center gap-1.5 truncate">
              <Store size={11} class="flex-shrink-0" /> Taller
            </span>
            <span class="font-mono text-[10px] font-bold px-1.5 rounded bg-primary-foreground/15">
              {activosTaller}
            </span>
          </a>
          <a
            href="/w/{workspace}/entregas/print?tipo=reparto"
            target="_blank"
            title="Imprimir hoja de ruta para el repartidor interno"
            class="w-full flex items-center justify-between px-2 py-1 rounded-lg bg-primary-foreground/10 hover:bg-primary-foreground/20 text-primary-foreground text-[10px] font-semibold transition-colors no-underline"
          >
            <span class="inline-flex items-center gap-1.5 truncate">
              <Car size={11} class="flex-shrink-0" /> Reparto
            </span>
            <span class="font-mono text-[10px] font-bold px-1.5 rounded bg-primary-foreground/15">
              {activosReparto}
            </span>
          </a>
          <a
            href="/w/{workspace}/entregas/print?tipo=envio"
            target="_blank"
            title="Imprimir listado de expediciones para mensajería (DHL, Correos...)"
            class="w-full flex items-center justify-between px-2 py-1 rounded-lg bg-primary-foreground/10 hover:bg-primary-foreground/20 text-primary-foreground text-[10px] font-semibold transition-colors no-underline"
          >
            <span class="inline-flex items-center gap-1.5 truncate">
              <Truck size={11} class="flex-shrink-0" /> Mensajería
            </span>
            <span class="font-mono text-[10px] font-bold px-1.5 rounded bg-primary-foreground/15">
              {activosEnvio}
            </span>
          </a>
        </div>
      </CardContent>
    </Card>
  </div>

  <ModalEditarTarea
    bind:open={modalEditarAbierto}
    tarea={tareaEnEdicion}
    {workspace}
    {listaComerciales}
    {listaAreas}
    {listaEstados}
    onGuardado={onTareaGuardada}
  />

  {#if modalEliminarAbierto}
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Cerrar modal de confirmación"
        class="absolute inset-0 bg-background/80 backdrop-blur-xs"
        onclick={() => (modalEliminarAbierto = false)}
      ></button>
      <div class="bg-card text-card-foreground rounded-3xl border border-border shadow-2xl w-full max-w-md z-10 p-6 space-y-4 text-center">
        <div class="w-11 h-11 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto mb-1 border border-destructive/20">
          <AlertTriangle size={20} strokeWidth={2} />
        </div>
        <div>
          <h3 class="text-lg font-semibold text-foreground tracking-tight">
            ¿Eliminar orden de trabajo?
          </h3>
          <p class="text-xs font-medium text-muted-foreground mt-1 leading-relaxed">
            Estás a punto de eliminar el parte <span class="text-destructive font-semibold">#{numParteAEliminar}</span>. Esta acción es permanente.
          </p>
        </div>
        <div class="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onclick={() => (modalEliminarAbierto = false)}
            class="w-full py-2.5 border border-border text-muted-foreground hover:text-foreground font-semibold text-xs rounded-xl cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onclick={confirmarEliminar}
            class="w-full py-2.5 bg-destructive text-destructive-foreground font-semibold text-xs rounded-xl shadow-sm cursor-pointer"
          >
            Sí, Eliminar
          </button>
        </div>
      </div>
    </div>
  {/if}

  <Toaster position="bottom-right" richColors />
</div>
