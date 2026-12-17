<script lang="ts">
  import {
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    ChevronDown,
    Calendar,
    Check,
    SearchX,
    Circle,
    CheckCircle2,
    Printer,
    Package,
    Flame,
    Pencil,
    Trash2,
    MoreHorizontal,
    Loader2,
    ArrowUpDown,
    Flag,
    FileText,
    Store,
    Car,
    Truck,
  } from "lucide-svelte";
  import {
    Table,
    TableHeader,
    TableBody,
    TableRow,
    TableHead,
    TableCell,
  } from "./ui/table";
  import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuLabel,
    DropdownMenuGroup,
  } from "./ui/dropdown-menu";
  import {
    LISTA_PRIORIDADES,
    PRIORIDADES_ESTILOS,
    TIPOS_ENTREGA,
    obtenerLogisticaTarea,
    evaluarVencimiento,
  } from "../utils/constants";

  type Tarea = {
    numParte: number | string;
    cliente: string;
    descripcionGeneral: string;
    comercial: string | null;
    diseñador?: string | null;
    estado: string;
    prioridad?: string | null;
    area: string;
    fechaSalida: string;
    subcontrata: string | null;
    acabadosJson?: string | null;
    desgloses?: Array<{ descripcionProducto: string; cantidad: number | null }>;
  };

  let {
    tareas = [],
    workspace = "produccion",
    busquedaGlobal = "",
    listaEstados = ["Por hacer", "Imprimiendo", "Manipulado", "Terminado"],
    coloresTextoEstado = {} as Record<string, string>,
    onEditarTarea = (_tarea: Tarea) => {},
    onEliminarTarea = (_numParte: number | string) => {},
    onActualizarEstadoRapido = (_numParte: number | string, _estado: string) => {},
    onActualizarPrioridadRapida = (_numParte: number | string, _prioridad: string) => {},
    onActualizarEntregaRapida = (_numParte: number | string, _tipoEntrega: string) => {},
  }: {
    tareas?: Tarea[];
    workspace?: string;
    busquedaGlobal?: string;
    listaEstados?: string[];
    coloresTextoEstado?: Record<string, string>;
    onEditarTarea?: (tarea: Tarea) => void;
    onEliminarTarea?: (numParte: number | string) => void;
    onActualizarEstadoRapido?: (numParte: number | string, estado: string) => void;
    onActualizarPrioridadRapida?: (numParte: number | string, prioridad: string) => void;
    onActualizarEntregaRapida?: (numParte: number | string, tipoEntrega: string) => void;
  } = $props();

  const ICONOS_ESTADO_LUCIDE: Record<string, any> = {
    Terminado: CheckCircle2,
    Imprimiendo: Printer,
    Manipulado: Package,
    Urgente: Flame,
    "Por hacer": Circle,
  };

  const añoActualNum = new Date().getFullYear();
  const añoActual = añoActualNum.toString();
  let añoSeleccionado = $state(añoActual);
  let dropdownAnioAbierto = $state(false);
  let filtroEstado = $state<string>("ACTIVOS"); // Por defecto oculta Terminados para foco de taller
  let ordenPor = $state<"fecha" | "recientes">("fecha");

  function obtenerAñoTarea(t: Tarea): string {
    if (t.fechaSalida) {
      const str = String(t.fechaSalida).trim();
      const matchIso = str.match(/^(\d{4})/);
      if (matchIso) return matchIso[1];
      const matchEs = str.match(/(\d{4})$/);
      if (matchEs) return matchEs[1];
      const d = new Date(str);
      if (!isNaN(d.getTime())) return d.getFullYear().toString();
    }
    if (t.numParte) {
      const matchNumParte = String(t.numParte).match(/^(\d{2})-/);
      if (matchNumParte) return `20${matchNumParte[1]}`;
    }
    return "";
  }

  const añosDisponibles = $derived.by(() => {
    const set = new Set<string>();
    const minAño = 2024;
    const maxAño = Math.max(añoActualNum + 1, 2027);
    for (let y = minAño; y <= maxAño; y++) set.add(y.toString());
    for (const t of tareas || []) {
      const a = obtenerAñoTarea(t);
      if (a) set.add(a);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  });

  const tareasPorAño = $derived.by(() => {
    if (añoSeleccionado === "todos") return tareas || [];
    return (tareas || []).filter((t) => obtenerAñoTarea(t) === añoSeleccionado);
  });

  let vistaActual = $state("todas");

  const vistasArea = [
    { id: "todas", label: "Todas" },
    { id: "digital", label: "Digital", areaId: "DIGITAL" },
    { id: "offset", label: "Offset", areaId: "OFFSET" },
    { id: "plotter", label: "Plotter", areaId: "PLOTTER" },
    { id: "mimaki", label: "Mimaki", areaId: "MIMAKI" },
    { id: "opx", label: "OPX", areaId: "OPX" },
    { id: "dtf", label: "DTF", areaId: "DTF" },
    { id: "diseno", label: "Diseño", areaId: "DISEÑO" },
    { id: "subcontrata", label: "Subcontrata", areaId: "SUBCONTRATA" },
  ];

  function coincideAreaTarea(tareaArea: string | null | undefined, areaId: string): boolean {
    const tokens = String(tareaArea || "")
      .toUpperCase()
      .split("/")
      .map((s) => s.trim())
      .filter(Boolean);
    return tokens.includes(areaId.toUpperCase());
  }

  function coincideEstadoFiltro(t: Tarea): boolean {
    if (filtroEstado === "TODOS") return true;
    if (filtroEstado === "ACTIVOS") return t.estado !== "Terminado";
    if (filtroEstado === "URGENTES") {
      return t.estado !== "Terminado" && (t.prioridad === "Urgente" || t.estado === "Urgente");
    }
    return t.estado === filtroEstado;
  }

  function contarTareasPorVista(vista: (typeof vistasArea)[number]): number {
    const base = tareasPorAño.filter(coincideEstadoFiltro);
    if (vista.id === "todas") return base.length;
    if (!vista.areaId) return 0;
    return base.filter((t) => coincideAreaTarea(t.area, vista.areaId!)).length;
  }

  function pesoPrioridad(p: string | null | undefined, estado: string): number {
    if (p === "Urgente" || estado === "Urgente") return 0;
    if (p === "Alta") return 1;
    if (p === "Pausa") return 3;
    return 2;
  }

  const tareasFiltradas = $derived.by(() => {
    const vistaObj = vistaActual !== "todas" ? vistasArea.find((v) => v.id === vistaActual) : null;
    const targetArea = vistaObj?.areaId || null;
    const query = (busquedaGlobal || "").toLowerCase().trim();

    const filtradas = tareasPorAño.filter((t) => {
      if (!coincideEstadoFiltro(t)) return false;
      if (targetArea && !coincideAreaTarea(t.area, targetArea)) return false;
      if (!query) return true;
      return (
        t.numParte.toString().toLowerCase().includes(query) ||
        (t.cliente && t.cliente.toLowerCase().includes(query)) ||
        (t.descripcionGeneral && t.descripcionGeneral.toLowerCase().includes(query)) ||
        (t.area && t.area.toLowerCase().includes(query)) ||
        (t.estado && t.estado.toLowerCase().includes(query)) ||
        (t.diseñador && t.diseñador.toLowerCase().includes(query))
      );
    });

    if (ordenPor === "fecha") {
      return [...filtradas].sort((a, b) => {
        // Terminados al final
        if (a.estado === "Terminado" && b.estado !== "Terminado") return 1;
        if (b.estado === "Terminado" && a.estado !== "Terminado") return -1;
        // Prioridad Urgente primero
        const pDiff = pesoPrioridad(a.prioridad, a.estado) - pesoPrioridad(b.prioridad, b.estado);
        if (pDiff !== 0) return pDiff;
        // Fecha de entrega más próxima primero
        const fa = a.fechaSalida || "9999-12-31";
        const fb = b.fechaSalida || "9999-12-31";
        return fa.localeCompare(fb);
      });
    }

    return [...filtradas].sort((a, b) =>
      String(b.numParte).localeCompare(String(a.numParte), undefined, { numeric: true }),
    );
  });

  function totalUnidadesTarea(t: Tarea): number {
    if (!Array.isArray(t.desgloses)) return 0;
    return t.desgloses.reduce((acc, d) => acc + (Number(d.cantidad) || 0), 0);
  }

  let paginaActual = $state(1);
  let tareasPorPagina = $state(10);

  $effect(() => {
    busquedaGlobal;
    vistaActual;
    añoSeleccionado;
    filtroEstado;
    ordenPor;
    tareasPorPagina;
    paginaActual = 1;
  });

  const totalTareasFiltradas = $derived(tareasFiltradas.length);
  const totalPaginas = $derived(Math.max(1, Math.ceil(totalTareasFiltradas / tareasPorPagina)));
  const tareasPaginadas = $derived(
    tareasFiltradas.slice((paginaActual - 1) * tareasPorPagina, paginaActual * tareasPorPagina),
  );
</script>

<div class="flex flex-col space-y-3.5 w-full">
  <!-- Fila 1: Pestañas por Área + Selector de Año -->
  <div class="flex flex-wrap items-center justify-between gap-3 px-0.5">
    <div class="flex items-center gap-1 bg-muted/70 p-1 rounded-2xl overflow-x-auto border border-border/60">
      {#each vistasArea as v (v.id)}
        {@const count = contarTareasPorVista(v)}
        <button
          type="button"
          onclick={() => (vistaActual = v.id)}
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap {vistaActual === v.id
            ? 'bg-card text-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground'}"
        >
          <span>{v.label}</span>
          {#if count > 0}
            <span
              class="px-1.5 py-0.5 rounded-full text-[10px] font-bold {vistaActual === v.id
                ? 'bg-primary/10 text-primary'
                : 'bg-background/70 text-muted-foreground'}"
            >
              {count}
            </span>
          {/if}
        </button>
      {/each}
    </div>

    <!-- Desplegable Filtro por Año -->
    <div class="relative inline-block text-left">
      <button
        type="button"
        onclick={() => (dropdownAnioAbierto = !dropdownAnioAbierto)}
        class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-border bg-card text-xs font-semibold hover:bg-accent transition-colors cursor-pointer outline-none shadow-2xs text-foreground"
        aria-haspopup="true"
        aria-expanded={dropdownAnioAbierto}
      >
        <Calendar size={14} class="text-primary" />
        <span>{añoSeleccionado === "todos" ? "Todos los años" : `Año ${añoSeleccionado}`}</span>
        <ChevronDown
          size={13}
          class="text-muted-foreground transition-transform duration-200 {dropdownAnioAbierto ? 'rotate-180' : ''}"
        />
      </button>

      {#if dropdownAnioAbierto}
        <div
          class="fixed inset-0 z-40 bg-transparent"
          onclick={() => (dropdownAnioAbierto = false)}
          role="presentation"
        ></div>

        <div class="absolute right-0 mt-1.5 w-48 rounded-2xl border border-border bg-popover text-popover-foreground p-1.5 shadow-xl z-50">
          <div class="px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">Filtrar por año</div>
          <div class="h-px bg-border my-1"></div>

          <div class="max-h-60 overflow-y-auto space-y-0.5">
            {#each añosDisponibles as año (año)}
              <button
                type="button"
                onclick={() => {
                  añoSeleccionado = año;
                  dropdownAnioAbierto = false;
                }}
                class="w-full flex items-center justify-between px-3 py-2 text-xs rounded-xl transition-colors cursor-pointer text-left {añoSeleccionado === año ? 'font-bold text-primary bg-primary/10' : 'text-foreground hover:bg-accent'}"
              >
                <div class="flex items-center gap-2">
                  <span>{año}</span>
                  {#if año === añoActual}
                    <span class="text-[9px] px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">Actual</span>
                  {/if}
                </div>
                {#if añoSeleccionado === año}
                  <Check size={14} class="text-primary" />
                {/if}
              </button>
            {/each}
          </div>

          <div class="h-px bg-border my-1"></div>

          <button
            type="button"
            onclick={() => {
              añoSeleccionado = "todos";
              dropdownAnioAbierto = false;
            }}
            class="w-full flex items-center justify-between px-3 py-2 text-xs rounded-xl transition-colors cursor-pointer text-left {añoSeleccionado === 'todos' ? 'font-bold text-primary bg-primary/10' : 'text-foreground hover:bg-accent'}"
          >
            <span>Todos los años</span>
            {#if añoSeleccionado === "todos"}
              <Check size={14} class="text-primary" />
            {/if}
          </button>
        </div>
      {/if}
    </div>
  </div>

  <!-- Fila 2: Filtros rápidos de Estado + Ordenación por Entrega / Nº Parte -->
  <div class="flex flex-wrap items-center justify-between gap-2.5 bg-card border border-border/70 px-3 py-2 rounded-2xl shadow-2xs">
    <div class="flex items-center gap-1.5 overflow-x-auto">
      {#each [
        { id: "ACTIVOS", label: "Solo activos" },
        { id: "URGENTES", label: "Urgentes" },
        { id: "Por hacer", label: "Por hacer" },
        { id: "Imprimiendo", label: "Imprimiendo" },
        { id: "Manipulado", label: "Manipulado" },
        { id: "Terminado", label: "Terminados" },
        { id: "TODOS", label: "Todos" },
      ] as pill}
        <button
          type="button"
          onclick={() => (filtroEstado = pill.id)}
          class="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap
            {filtroEstado === pill.id
              ? pill.id === 'URGENTES'
                ? 'bg-rose-600 text-white shadow-2xs'
                : 'bg-primary text-primary-foreground shadow-2xs'
              : 'text-muted-foreground hover:text-foreground hover:bg-accent'}"
        >
          {pill.label}
        </button>
      {/each}
    </div>

    <button
      type="button"
      onclick={() => (ordenPor = ordenPor === "fecha" ? "recientes" : "fecha")}
      class="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-border bg-muted/40 hover:bg-accent text-[11px] font-semibold text-foreground transition-colors cursor-pointer whitespace-nowrap"
      title="Cambiar criterio de ordenación"
    >
      <ArrowUpDown size={12} class="text-muted-foreground" />
      <span>{ordenPor === "fecha" ? "Orden: Entrega y Prioridad" : "Orden: Más recientes"}</span>
    </button>
  </div>

  <!-- Contenedor Principal de la Tabla -->
  <div class="bg-card rounded-3xl border border-border shadow-xs overflow-hidden flex flex-col">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead class="w-36 pl-6">Estado</TableHead>
          <TableHead>Parte / Trabajo</TableHead>
          <TableHead class="w-32">Prioridad</TableHead>
          <TableHead class="w-36">Envío</TableHead>
          <TableHead class="w-40">Entrega</TableHead>
          <TableHead class="w-32">Área</TableHead>
          <TableHead class="text-right pr-6 w-28">Acciones</TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {#each tareasPaginadas as tarea (tarea.numParte)}
          {@const estadoVisible = tarea.estado === "Urgente" ? "Por hacer" : (tarea.estado || "Por hacer")}
          {@const prioridadVisible = tarea.estado === "Urgente" ? "Urgente" : (tarea.prioridad || "Normal")}
          {@const venc = evaluarVencimiento(tarea.fechaSalida, estadoVisible)}
          {@const logistica = obtenerLogisticaTarea(tarea.acabadosJson)}
          {@const totalUds = totalUnidadesTarea(tarea)}
          <TableRow class={venc.tipo === "atrasado" ? "bg-rose-500/[0.03]" : ""}>
            <TableCell class="pl-6">
              <span
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap {coloresTextoEstado[
                  estadoVisible
                ] || 'bg-muted text-muted-foreground border border-border'}"
              >
                {#if estadoVisible === "Terminado"}
                  <CheckCircle2 size={13} strokeWidth={2.2} class="flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
                {:else if estadoVisible === "Por hacer"}
                  <Circle size={12} strokeWidth={2.2} class="flex-shrink-0" />
                {:else if estadoVisible === "Imprimiendo"}
                  <Printer size={13} strokeWidth={2} class="flex-shrink-0 animate-pulse" />
                {:else if estadoVisible === "Manipulado"}
                  <Package size={13} strokeWidth={2} class="flex-shrink-0" />
                {:else}
                  <Loader2 size={13} strokeWidth={2} class="flex-shrink-0" />
                {/if}
                <span>{estadoVisible}</span>
              </span>
            </TableCell>

            <TableCell>
              <div class="flex flex-col min-w-0">
                <div class="flex items-center gap-2 min-w-0">
                  <span
                    class="text-xs font-semibold text-foreground max-w-md truncate {tarea.estado === 'Terminado'
                      ? 'line-through text-muted-foreground font-medium'
                      : ''}"
                  >
                    #{tarea.numParte} — {tarea.cliente}
                  </span>
                  {#if totalUds > 0}
                    <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground border border-border whitespace-nowrap">
                      {totalUds.toLocaleString()} uds
                    </span>
                  {/if}
                </div>
                {#if tarea.descripcionGeneral}
                  <span class="text-[11px] text-muted-foreground truncate max-w-lg mt-0.5">
                    {tarea.descripcionGeneral}
                  </span>
                {/if}
              </div>
            </TableCell>

            <TableCell>
              {#if estadoVisible === "Terminado"}
                <span class="text-[11px] font-medium text-muted-foreground/60">—</span>
              {:else}
                <span
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider whitespace-nowrap {PRIORIDADES_ESTILOS[
                    prioridadVisible
                  ] || PRIORIDADES_ESTILOS.Normal}"
                >
                  {#if prioridadVisible === "Urgente"}
                    <Flame size={11} class="flex-shrink-0" />
                  {:else if prioridadVisible === "Alta"}
                    <Flag size={11} class="flex-shrink-0" />
                  {/if}
                  <span>{prioridadVisible}</span>
                </span>
              {/if}
            </TableCell>

            <TableCell>
              <span
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold border whitespace-nowrap
                  {logistica.tipoEntrega === 'reparto'
                    ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20'
                    : logistica.tipoEntrega === 'envio'
                      ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20'
                      : 'bg-muted text-muted-foreground border-border'}"
                title={logistica.tipoEntrega === 'reparto' ? 'Reparto propio' : logistica.tipoEntrega === 'envio' ? 'Envío mensajería' : 'Recogida en taller'}
              >
                {#if logistica.tipoEntrega === "reparto"}
                  <Car size={11} class="flex-shrink-0" /> Reparto
                {:else if logistica.tipoEntrega === "envio"}
                  <Truck size={11} class="flex-shrink-0" /> Mensajería
                {:else}
                  <Store size={11} class="flex-shrink-0" /> Taller
                {/if}
              </span>
            </TableCell>

            <TableCell>
              <div class="flex flex-col items-start gap-1">
                <span class="text-xs font-semibold text-foreground tabular-nums whitespace-nowrap">
                  {tarea.fechaSalida || "Sin fecha"}
                </span>
                {#if venc.etiqueta}
                  <span class="text-[9px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider border whitespace-nowrap {venc.clase}">
                    {venc.etiqueta}
                  </span>
                {/if}
              </div>
            </TableCell>

            <TableCell>
              <span class="text-[9px] font-semibold px-2.5 py-1 rounded-lg uppercase tracking-wider bg-muted text-muted-foreground border border-border">
                {tarea.area}
              </span>
            </TableCell>

            <TableCell class="text-right pr-4">
              <div class="inline-flex items-center justify-end gap-1">
                <a
                  href="/w/{workspace}/parte/{encodeURIComponent(String(tarea.numParte))}/print"
                  target="_blank"
                  title="Abrir Ficha Técnica A3"
                  class="inline-flex items-center justify-center p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                >
                  <FileText size={15} strokeWidth={2} />
                </a>

                <DropdownMenu>
                  <DropdownMenuTrigger
                    class="inline-flex items-center justify-center p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer outline-none"
                    title="Opciones del parte"
                  >
                    <MoreHorizontal size={17} strokeWidth={2} />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" class="w-56">
                    <DropdownMenuItem onSelect={() => onEditarTarea(tarea)}>
                      <Pencil size={14} strokeWidth={2} class="text-muted-foreground" />
                      <span>Editar parte completo</span>
                    </DropdownMenuItem>

                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>Cambiar estado</DropdownMenuLabel>
                      {#each listaEstados as estadoOpcion (estadoOpcion)}
                        {#if estadoOpcion !== tarea.estado}
                          {@const IconoOpcion = ICONOS_ESTADO_LUCIDE[estadoOpcion] || Circle}
                          <DropdownMenuItem
                            onSelect={() => onActualizarEstadoRapido(tarea.numParte, estadoOpcion)}
                          >
                            <IconoOpcion
                              size={14}
                              strokeWidth={2}
                              class="flex-shrink-0
                                {estadoOpcion === 'Terminado' ? 'text-emerald-500' : ''}
                                {estadoOpcion === 'Imprimiendo' ? 'text-blue-500' : ''}
                                {estadoOpcion === 'Manipulado' ? 'text-amber-500' : ''}
                                {estadoOpcion === 'Por hacer' ? 'text-muted-foreground' : ''}"
                            />
                            <span>{estadoOpcion}</span>
                          </DropdownMenuItem>
                        {/if}
                      {/each}
                    </DropdownMenuGroup>

                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>Prioridad</DropdownMenuLabel>
                      {#each LISTA_PRIORIDADES as prio}
                        {#if prio !== (tarea.prioridad || "Normal")}
                          <DropdownMenuItem
                            onSelect={() => onActualizarPrioridadRapida(tarea.numParte, prio)}
                          >
                            <Flag
                              size={13}
                              class="flex-shrink-0
                                {prio === 'Urgente' ? 'text-rose-500' : ''}
                                {prio === 'Alta' ? 'text-amber-500' : ''}
                                {prio === 'Normal' ? 'text-blue-500' : ''}
                                {prio === 'Pausa' ? 'text-muted-foreground' : ''}"
                            />
                            <span>Prioridad {prio}</span>
                          </DropdownMenuItem>
                        {/if}
                      {/each}
                    </DropdownMenuGroup>

                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>Tipo de entrega</DropdownMenuLabel>
                      {#each TIPOS_ENTREGA as ent}
                        {#if ent.id !== logistica.tipoEntrega}
                          <DropdownMenuItem
                            onSelect={() => onActualizarEntregaRapida(tarea.numParte, ent.id)}
                          >
                            {#if ent.id === "reparto"}
                              <Car size={13} class="flex-shrink-0 text-indigo-500" />
                            {:else if ent.id === "envio"}
                              <Truck size={13} class="flex-shrink-0 text-sky-500" />
                            {:else}
                              <Store size={13} class="flex-shrink-0 text-muted-foreground" />
                            {/if}
                            <span>{ent.label}</span>
                          </DropdownMenuItem>
                        {/if}
                      {/each}
                    </DropdownMenuGroup>

                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => onEliminarTarea(tarea.numParte)}
                      class="text-destructive focus:bg-destructive/10"
                    >
                      <Trash2 size={14} strokeWidth={2} />
                      <span>Eliminar parte</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </TableCell>
          </TableRow>
        {:else}
          <TableRow>
            <TableCell colspan={7} class="px-6 py-12 text-center text-xs font-semibold text-muted-foreground">
              <SearchX size={24} strokeWidth={1.5} class="mx-auto mb-1 opacity-40" />
              <span>No hay órdenes que coincidan con los filtros actuales.</span>
            </TableCell>
          </TableRow>
        {/each}
      </TableBody>
    </Table>

    <!-- Footer de Paginación -->
    <div class="border-t border-border px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4 bg-card flex-shrink-0 text-xs">
      <div class="text-[11px] font-semibold text-muted-foreground">
        Mostrando {totalTareasFiltradas === 0 ? 0 : (paginaActual - 1) * tareasPorPagina + 1} –
        {Math.min(paginaActual * tareasPorPagina, totalTareasFiltradas)} de
        {totalTareasFiltradas} partes
      </div>

      <div class="flex items-center gap-4 flex-wrap justify-end">
        <div class="flex items-center gap-2">
          <span class="text-[11px] font-medium text-muted-foreground">Filas:</span>
          <select
            bind:value={tareasPorPagina}
            class="px-2.5 py-1 text-xs font-semibold rounded-xl border border-border bg-background text-foreground cursor-pointer outline-none"
          >
            {#each [8, 10, 20, 50] as limit}
              <option value={limit}>{limit}</option>
            {/each}
          </select>
        </div>

        <span class="text-xs font-semibold px-3 py-1 bg-muted text-foreground rounded-lg">
          Página {paginaActual} de {totalPaginas}
        </span>

        <div class="flex items-center gap-1">
          <button
            type="button"
            onclick={() => (paginaActual = 1)}
            disabled={paginaActual === 1}
            title="Primera página"
            class="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-border bg-card hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronsLeft size={15} />
          </button>
          <button
            type="button"
            onclick={() => { if (paginaActual > 1) paginaActual--; }}
            disabled={paginaActual === 1}
            title="Página anterior"
            class="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-border bg-card hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            onclick={() => { if (paginaActual < totalPaginas) paginaActual++; }}
            disabled={paginaActual === totalPaginas}
            title="Página siguiente"
            class="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-border bg-card hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronRight size={15} />
          </button>
          <button
            type="button"
            onclick={() => (paginaActual = totalPaginas)}
            disabled={paginaActual === totalPaginas}
            title="Última página"
            class="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-border bg-card hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronsRight size={15} />
          </button>
        </div>
      </div>
    </div>
  </div>
</div>
