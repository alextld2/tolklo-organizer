<script lang="ts">
  import { busquedaGlobal } from "../stores/busqueda";
  import {
    ESTADOS_ESTILOS,
    LISTA_ESTADOS,
    PRIORIDADES_ESTILOS,
    evaluarVencimiento,
  } from "../utils/constants";
  import {
    CalendarDays,
    SearchX,
    Flame,
    X,
    Printer,
    Package,
    User,
    Palette,
    Layers,
    Calendar,
    ArrowUpRight,
    Loader2,
  } from "lucide-svelte";

  export let trabajosProximos: any[] = [];
  export let workspace: string = "produccion";

  let trabajosLocales: any[] = [];
  $: trabajosLocales = [...trabajosProximos];

  let elementosPorPagina = 5;
  let paginaActual = 0;

  let tareaActiva: any = null;
  let desglosesActivos: any[] = [];
  let cargandoDetalle = false;
  let guardandoEstado = false;

  const normalizarTexto = (texto: string) =>
    String(texto || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  function estadoNormalizado(t: any): string {
    return t.estado === "Urgente" ? "Por hacer" : (t.estado || "Por hacer");
  }

  function esUrgente(t: any): boolean {
    return t.prioridad === "Urgente" || t.estado === "Urgente";
  }

  function pesoPrioridad(t: any): number {
    if (esUrgente(t)) return 0;
    if (t.prioridad === "Alta") return 1;
    if (t.prioridad === "Pausa") return 3;
    return 2;
  }

  $: trabajosFiltrados = trabajosLocales
    .filter((trabajo) => trabajo.estado !== "Terminado")
    .filter((trabajo) => {
      const query = normalizarTexto($busquedaGlobal);
      if (!query) return true;
      return (
        normalizarTexto(trabajo.cliente).includes(query) ||
        String(trabajo.numParte).includes(query) ||
        normalizarTexto(trabajo.descripcionGeneral).includes(query)
      );
    })
    .sort((a, b) => {
      const pDiff = pesoPrioridad(a) - pesoPrioridad(b);
      if (pDiff !== 0) return pDiff;
      return String(a.fechaSalida || "9999-12-31").localeCompare(
        String(b.fechaSalida || "9999-12-31"),
      );
    });

  $: trabajosLimitados = trabajosFiltrados.slice(0, 50);
  $: if ($busquedaGlobal !== undefined) paginaActual = 0;
  $: totalPaginas = Math.max(1, Math.ceil(trabajosLimitados.length / elementosPorPagina));
  $: if (paginaActual >= totalPaginas) paginaActual = 0;
  $: trabajosVisibles = trabajosLimitados.slice(
    paginaActual * elementosPorPagina,
    (paginaActual + 1) * elementosPorPagina,
  );

  async function abrirDetalleRapido(trabajo: any) {
    tareaActiva = {
      ...trabajo,
      estado: estadoNormalizado(trabajo),
      prioridad: esUrgente(trabajo) ? "Urgente" : (trabajo.prioridad || "Normal"),
    };
    desglosesActivos = [];
    cargandoDetalle = true;
    try {
      const res = await fetch(`/api/tarea/${encodeURIComponent(String(trabajo.numParte))}.json`);
      if (res.ok) {
        const data = await res.json();
        desglosesActivos = data.desgloses || [];
      }
    } catch {
      desglosesActivos = [];
    } finally {
      cargandoDetalle = false;
    }
  }

  async function cambiarEstadoRapido(nuevoEstado: string) {
    if (!tareaActiva || tareaActiva.estado === nuevoEstado) return;
    guardandoEstado = true;
    const numParte = tareaActiva.numParte;
    try {
      const res = await fetch("/api/actualizar-tarea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: numParte,
          numParte,
          workspaceId: workspace,
          estado: nuevoEstado,
        }),
      });
      if (res.ok) {
        trabajosLocales = trabajosLocales.map((t) =>
          String(t.numParte) === String(numParte) ? { ...t, estado: nuevoEstado } : t,
        );
        tareaActiva = { ...tareaActiva, estado: nuevoEstado };
        if (nuevoEstado === "Terminado") {
          tareaActiva = null;
        }
      }
    } finally {
      guardandoEstado = false;
    }
  }
</script>

<!-- Tarjeta unificada en la misma línea visual que Actividad de Máquinas -->
<div class="bg-card text-card-foreground border border-border rounded-3xl p-6 flex flex-col justify-between transition-colors shadow-xs h-full font-sans">
  <div>
    <div class="flex items-start justify-between gap-3 mb-4">
      <div>
        <h3 class="text-sm font-semibold text-foreground tracking-tight">
          Pedidos Activos
        </h3>
        <p class="text-[11px] text-muted-foreground mt-0.5">
          Ordenados por prioridad y entrega más próxima. Pulsa en uno para gestionar.
        </p>
      </div>

      <a
        href="/w/{workspace}/calendar"
        class="text-[11px] font-medium text-foreground border border-border bg-muted/40 px-2.5 py-1.5 rounded-xl hover:bg-accent transition-colors flex items-center gap-1.5 cursor-pointer select-none no-underline flex-shrink-0"
      >
        <CalendarDays size={13} strokeWidth={2} />
        <span>Ver Agenda</span>
      </a>
    </div>

    <div class="space-y-2.5">
      {#each trabajosVisibles as trabajo (trabajo.numParte)}
        {@const estVisible = estadoNormalizado(trabajo)}
        {@const urgente = esUrgente(trabajo)}
        {@const venc = evaluarVencimiento(trabajo.fechaSalida, estVisible)}
        <button
          type="button"
          on:click={() => abrirDetalleRapido(trabajo)}
          class="w-full text-left p-3 bg-muted/50 hover:bg-accent/70 border border-border rounded-xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition-colors cursor-pointer group"
        >
          <div class="flex flex-col min-w-0 flex-1">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-xs font-semibold text-foreground truncate">
                Parte #{trabajo.numParte} — {trabajo.cliente}
              </span>
              {#if urgente}
                <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider flex-shrink-0 {PRIORIDADES_ESTILOS.Urgente}">
                  <Flame size={9} /> Urgente
                </span>
              {/if}
            </div>
            <span class="text-[10px] text-muted-foreground font-medium mt-0.5 truncate uppercase">
              {trabajo.descripcionGeneral || "Sin descripción"}
            </span>
          </div>

          <div class="flex items-center gap-1.5 flex-wrap sm:flex-nowrap flex-shrink-0 ml-auto">
            {#if venc.etiqueta}
              <span class="px-2 py-0.5 text-[9px] rounded font-semibold uppercase tracking-wider border {venc.clase}">
                {venc.etiqueta}
              </span>
            {:else if trabajo.fechaSalida}
              <span class="text-[10px] font-medium text-muted-foreground tabular-nums mr-0.5">
                {trabajo.fechaSalida}
              </span>
            {/if}

            <span
              class="px-2 py-0.5 text-[9px] rounded font-semibold uppercase tracking-wider border {ESTADOS_ESTILOS[estVisible] || 'bg-muted text-muted-foreground border-border'}"
            >
              {estVisible}
            </span>

            <span class="px-2 py-0.5 text-[9px] rounded font-semibold uppercase tracking-wider bg-card border border-border text-muted-foreground">
              {trabajo.area}
            </span>
          </div>
        </button>
      {:else}
        <div class="py-10 text-center text-muted-foreground flex flex-col items-center justify-center gap-2">
          <SearchX size={24} strokeWidth={1.5} class="opacity-35" />
          <p class="text-[11px] font-medium">
            No se encontraron partes activos que coincidan con la búsqueda.
          </p>
        </div>
      {/each}
    </div>
  </div>

  {#if totalPaginas > 1}
    <div class="flex justify-center items-center gap-2 pt-4 mt-2 flex-shrink-0">
      {#each Array(totalPaginas) as _, i}
        <button
          type="button"
          on:click={() => (paginaActual = i)}
          class={`h-1.5 rounded-full transition-all duration-300 cursor-pointer outline-none
            ${paginaActual === i ? 'w-5 bg-foreground' : 'w-1.5 bg-border hover:bg-muted-foreground'}`}
          aria-label="Ir a página {i + 1}"
        ></button>
      {/each}
    </div>
  {/if}
</div>

<!-- Modal Rápido de Acción del Pedido -->
{#if tareaActiva}
  <div class="fixed inset-0 z-[270] flex items-center justify-center p-4 font-sans">
    <button
      type="button"
      aria-label="Cerrar detalle"
      class="absolute inset-0 bg-background/80 backdrop-blur-xs border-none cursor-default"
      on:click={() => (tareaActiva = null)}
    ></button>

    <div class="bg-card text-card-foreground border border-border rounded-3xl p-6 w-full max-w-xl shadow-2xl relative z-10 space-y-5 max-h-[90vh] overflow-y-auto">
      <div class="flex items-start justify-between gap-3">
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2.5 py-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-lg uppercase">
              Parte #{tareaActiva.numParte}
            </span>
            <span class="px-2.5 py-1 text-[10px] font-semibold rounded-lg uppercase border {ESTADOS_ESTILOS[tareaActiva.estado] || ''}">
              {tareaActiva.estado}
            </span>
            {#if tareaActiva.prioridad === "Urgente"}
              <span class="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold rounded-lg uppercase border {PRIORIDADES_ESTILOS.Urgente}">
                <Flame size={10} /> Urgente
              </span>
            {/if}
          </div>
          <h3 class="text-xl font-bold text-foreground uppercase mt-2">
            {tareaActiva.cliente}
          </h3>
        </div>
        <button
          type="button"
          on:click={() => (tareaActiva = null)}
          class="p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div class="bg-muted/50 border border-border rounded-xl p-2.5">
          <span class="text-[9px] uppercase text-muted-foreground font-semibold flex items-center gap-1"><Calendar class="w-3 h-3" /> Entrega</span>
          <p class="font-semibold text-foreground mt-1">{tareaActiva.fechaSalida || "Sin fecha"}</p>
        </div>
        <div class="bg-muted/50 border border-border rounded-xl p-2.5">
          <span class="text-[9px] uppercase text-muted-foreground font-semibold flex items-center gap-1"><Layers class="w-3 h-3" /> Área</span>
          <p class="font-semibold text-foreground mt-1 truncate">{tareaActiva.area}</p>
        </div>
        <div class="bg-muted/50 border border-border rounded-xl p-2.5">
          <span class="text-[9px] uppercase text-muted-foreground font-semibold flex items-center gap-1"><User class="w-3 h-3" /> Comercial</span>
          <p class="font-semibold text-foreground mt-1 truncate">{tareaActiva.comercial || "—"}</p>
        </div>
        <div class="bg-muted/50 border border-border rounded-xl p-2.5">
          <span class="text-[9px] uppercase text-muted-foreground font-semibold flex items-center gap-1"><Palette class="w-3 h-3" /> Diseñador</span>
          <p class="font-semibold text-foreground mt-1 truncate">{tareaActiva.diseñador || "—"}</p>
        </div>
      </div>

      {#if tareaActiva.descripcionGeneral}
        <div class="bg-muted/30 border border-border rounded-2xl p-3.5 text-xs text-foreground">
          {tareaActiva.descripcionGeneral}
        </div>
      {/if}

      <div class="border border-border rounded-2xl overflow-hidden">
        <div class="bg-muted/50 px-4 py-2 border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Package class="w-3.5 h-3.5" /> Desglose de Productos
        </div>
        {#if cargandoDetalle}
          <div class="p-6 text-center text-muted-foreground text-xs flex items-center justify-center gap-2">
            <Loader2 class="w-4 h-4 animate-spin" /> Cargando líneas...
          </div>
        {:else if desglosesActivos.length > 0}
          <div class="divide-y divide-border text-xs">
            {#each desglosesActivos as d}
              <div class="px-4 py-2.5 flex items-center justify-between gap-2">
                <span class="font-medium text-foreground">{d.descripcionProducto}</span>
                <span class="font-semibold text-primary whitespace-nowrap">{(d.cantidad ?? 0).toLocaleString()} uds</span>
              </div>
            {/each}
          </div>
        {:else}
          <p class="p-4 text-xs text-muted-foreground italic text-center">Sin líneas de desglose.</p>
        {/if}
      </div>

      <div class="space-y-2">
        <span class="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
          Cambiar estado en 1 clic
        </span>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {#each LISTA_ESTADOS as est}
            <button
              type="button"
              disabled={guardandoEstado || tareaActiva.estado === est}
              on:click={() => cambiarEstadoRapido(est)}
              class="px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer disabled:cursor-default
                {tareaActiva.estado === est
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background hover:bg-accent border-border text-foreground'}"
            >
              {est}
            </button>
          {/each}
        </div>
      </div>

      <div class="flex items-center justify-between pt-2 border-t border-border">
        <a
          href="/w/{workspace}/tasks"
          class="text-xs font-semibold text-muted-foreground hover:text-foreground no-underline"
        >
          Ir al listado completo →
        </a>
        <a
          href="/w/{workspace}/parte/{encodeURIComponent(String(tareaActiva.numParte))}/print"
          target="_blank"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 no-underline"
        >
          <Printer class="w-3.5 h-3.5" />
          <span>Ficha A3</span>
          <ArrowUpRight class="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  </div>
{/if}
