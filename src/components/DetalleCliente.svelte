<script lang="ts">
  import { fly, slide, fade } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import {
    ArrowLeft,
    MapPin,
    ChevronDown,
    Handshake,
    Printer,
    Trash2,
    Phone,
    Plus,
    X,
    Loader2,
    FolderOpen,
    CheckCircle2,
    Package,
    Flame,
    Circle,
    User,
    Palette,
    Layers,
    ListOrdered,
  } from "lucide-svelte";

  export let nombreCliente: string = "";
  export let workspace: string = "produccion";
  export let trabajos: Array<{
    numParte: string | number;
    descripcionGeneral?: string | null;
    comercial?: string | null;
    diseñador?: string | null;
    estado: string;
    fechaSalida: string;
    area: string;
    subcontrata?: string | null;
    desgloses?: Array<{ descripcionProducto: string; cantidad: number }>;
  }> = [];

  // --- GESTIÓN DE DIRECCIONES (MODAL) ---
  let mostrarModalDirecciones = false;
  let direcciones: Array<{
    id: number;
    cliente: string;
    calle: string;
    ciudad: string;
    provincia: string | null;
    codigoPostal: string;
    pais: string;
    telefono: string | null;
    notas: string | null;
  }> = [];

  let cargandoDirecciones = false;
  let confirmandoEliminarId: number | null = null;
  let eliminandoDireccionId: number | null = null;
  let errorDirecciones = "";

  async function cargarDirecciones() {
    cargandoDirecciones = true;
    errorDirecciones = "";
    try {
      const resp = await fetch(
        `/api/direcciones/list?cliente=${encodeURIComponent(nombreCliente)}`,
      );
      if (resp.ok) {
        direcciones = await resp.json();
      } else {
        const errorData = await resp.json().catch(() => ({}));
        errorDirecciones = errorData.error || "Error al cargar direcciones.";
      }
    } catch (err: any) {
      errorDirecciones = err.message || "Error al cargar direcciones.";
    } finally {
      cargandoDirecciones = false;
    }
  }

  function abrirModalDirecciones() {
    mostrarModalDirecciones = true;
    confirmandoEliminarId = null;
    errorDirecciones = "";
    cargarDirecciones();
  }

  function cerrarModalDirecciones() {
    mostrarModalDirecciones = false;
  }

  async function eliminarDireccion(id: number) {
    eliminandoDireccionId = id;
    errorDirecciones = "";
    try {
      const resp = await fetch("/api/direcciones/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, workspaceId: workspace }),
      });

      if (resp.ok) {
        confirmandoEliminarId = null;
        await cargarDirecciones();
      } else {
        const errorData = await resp.json().catch(() => ({}));
        errorDirecciones = errorData.error || "Error al eliminar la dirección.";
      }
    } catch (err: any) {
      errorDirecciones = err.message || "Error al eliminar la dirección.";
    } finally {
      eliminandoDireccionId = null;
    }
  }

  // --- SUBMODAL DE NUEVA DIRECCIÓN ---
  let mostrarModalNuevaDireccion = false;
  let nuevaDireccion = {
    calle: "",
    ciudad: "",
    provincia: "",
    codigoPostal: "",
    pais: "España",
    telefono: "",
    notas: "",
  };
  let guardandoDireccion = false;
  let errorNuevaDireccion = "";

  function abrirModalNuevaDireccion() {
    mostrarModalNuevaDireccion = true;
    errorNuevaDireccion = "";
    nuevaDireccion = {
      calle: "",
      ciudad: "",
      provincia: "",
      codigoPostal: "",
      pais: "España",
      telefono: "",
      notas: "",
    };
  }

  function cerrarModalNuevaDireccion() {
    mostrarModalNuevaDireccion = false;
  }

  async function guardarNuevaDireccion() {
    if (
      !nuevaDireccion.calle ||
      !nuevaDireccion.ciudad ||
      !nuevaDireccion.codigoPostal
    ) {
      errorNuevaDireccion = "Por favor, completa los campos requeridos (*).";
      return;
    }

    guardandoDireccion = true;
    errorNuevaDireccion = "";
    try {
      const resp = await fetch(`/api/direcciones/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente: nombreCliente,
          workspaceId: workspace,
          ...nuevaDireccion,
        }),
      });

      if (resp.ok) {
        await cargarDirecciones();
        cerrarModalNuevaDireccion();
      } else {
        const errorData = await resp.json().catch(() => ({}));
        errorNuevaDireccion =
          errorData.error || "Error al guardar la dirección.";
      }
    } catch (err: any) {
      errorNuevaDireccion = err.message || "Error al guardar la dirección.";
    } finally {
      guardandoDireccion = false;
    }
  }

  function extraerAñoTrabajo(t: any): string {
    if (t.fechaSalida) {
      const s = String(t.fechaSalida).trim();
      const mIso = s.match(/^(\d{4})/);
      if (mIso) return mIso[1];
      const mEs = s.match(/(\d{4})$/);
      if (mEs) return mEs[1];
      const d = new Date(s);
      if (!isNaN(d.getTime())) return d.getFullYear().toString();
    }
    const mParte = String(t.numParte || "").match(/^(\d{2})-/);
    if (mParte) return `20${mParte[1]}`;
    return new Date().getFullYear().toString();
  }

  $: añosDisponibles = [
    ...new Set(trabajos.map((t) => extraerAñoTrabajo(t))),
  ].sort((a, b) => b.localeCompare(a));

  let añoSeleccionado = "TODOS";

  $: totalTrabajosHistoricos = trabajos.length;

  $: trabajosFiltradosPorAño = [...trabajos]
    .filter((t) => añoSeleccionado === "TODOS" || extraerAñoTrabajo(t) === añoSeleccionado)
    .sort((a, b) =>
      String(b.numParte).localeCompare(String(a.numParte), undefined, {
        numeric: true,
      }),
    );

  const coloresEstado: Record<string, string> = {
    Terminado:
      "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20",
    Imprimiendo:
      "text-blue-600 dark:text-blue-400 bg-blue-500/10 border border-blue-500/20",
    Manipulado:
      "text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20",
    Urgente:
      "text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/25 font-semibold animate-pulse",
    "Por hacer":
      "text-muted-foreground bg-muted border border-border",
  };

  let parteExpandido: string | number | null = null;

  function toggleAcordeon(numParte: string | number) {
    parteExpandido = parteExpandido === numParte ? null : numParte;
  }
</script>

<div class="w-full font-sans flex flex-col h-full space-y-5 text-foreground">
  <div class="flex items-center flex-shrink-0 pt-1">
    <a
      href="/w/{workspace}/clients"
      class="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors group no-underline"
    >
      <ArrowLeft class="w-4 h-4 transition-transform group-hover:-translate-x-1" />
      <span>Volver al directorio de clientes</span>
    </a>
  </div>

  <!-- CABECERA DE CLIENTE -->
  <div
    class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card border border-border p-6 rounded-3xl shadow-xs flex-shrink-0 transition-colors"
  >
    <div class="flex items-center gap-4 min-w-0">
      <div
        class="w-14 h-14 rounded-2xl flex items-center justify-center font-semibold text-xl border border-primary/20 bg-primary/10 text-primary shadow-xs flex-shrink-0"
      >
        {nombreCliente.charAt(0).toUpperCase()}
      </div>

      <div class="space-y-0.5 min-w-0">
        <div class="flex items-center gap-2.5 flex-wrap">
          <h1 class="text-2xl font-semibold text-foreground tracking-tight truncate">
            {nombreCliente}
          </h1>
          <span
            class="bg-primary/10 text-primary text-[9px] font-semibold tracking-widest uppercase px-2 py-0.5 rounded-md border border-primary/20"
          >
            Cliente Activo
          </span>
        </div>
        <p class="text-xs font-medium text-muted-foreground">
          Ficha de direcciones de entrega e historial de órdenes de producción.
        </p>
      </div>
    </div>

    <div class="flex items-center gap-3 flex-wrap sm:self-center">
      <button
        type="button"
        on:click={abrirModalDirecciones}
        class="bg-primary/10 hover:bg-primary/20 text-primary px-4 py-2.5 rounded-2xl font-semibold text-xs tracking-wide transition-all flex items-center gap-2 cursor-pointer border border-primary/20"
      >
        <MapPin class="w-4 h-4" />
        <span>Direcciones</span>
      </button>

      <div class="bg-muted border border-border px-5 py-2 rounded-2xl flex flex-col items-end justify-center">
        <span class="text-[9px] font-semibold text-muted-foreground uppercase tracking-widest leading-none">
          Historial Total
        </span>
        <span class="text-sm font-semibold mt-1 text-foreground tabular-nums leading-none">
          {totalTrabajosHistoricos.toString().padStart(2, "0")} órdenes
        </span>
      </div>
    </div>
  </div>

  <!-- FILTRO DE AÑOS -->
  {#if añosDisponibles.length > 0}
    <div class="flex flex-wrap items-center gap-1.5 flex-shrink-0 bg-muted p-1 rounded-xl w-fit border border-border">
      <button
        type="button"
        on:click={() => (añoSeleccionado = "TODOS")}
        class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer
               {añoSeleccionado === 'TODOS'
          ? 'bg-primary text-primary-foreground shadow-xs'
          : 'text-muted-foreground hover:text-foreground hover:bg-card'}"
      >
        Todos
      </button>
      {#each añosDisponibles as año}
        <button
          type="button"
          on:click={() => (añoSeleccionado = año)}
          class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer
                 {añoSeleccionado === año
            ? 'bg-primary text-primary-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground hover:bg-card'}"
        >
          {año}
        </button>
      {/each}
    </div>
  {/if}

  <!-- LISTADO DE PARTES DEL CLIENTE -->
  <div class="space-y-2.5 flex-1 overflow-y-auto pr-1 min-h-0 pb-6">
    {#each trabajosFiltradosPorAño as trabajo, i (trabajo.numParte)}
      {@const estaAbierto = parteExpandido === trabajo.numParte}

      <div
        in:fly={{ y: 12, duration: 250, delay: Math.min(i * 25, 200), easing: cubicOut }}
        class="bg-card text-card-foreground border rounded-2xl flex flex-col shadow-xs overflow-hidden transition-all duration-200
          {estaAbierto ? 'border-primary ring-1 ring-ring bg-muted/20' : 'border-border'}
          {trabajo.estado === 'Terminado' && !estaAbierto ? 'opacity-70' : 'hover:shadow-sm'}"
      >
        <div
          role="button"
          tabindex="0"
          on:click={() => toggleAcordeon(trabajo.numParte)}
          on:keydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggleAcordeon(trabajo.numParte))}
          class="p-4 flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 cursor-pointer select-none w-full"
        >
          <div class="text-xs font-semibold text-foreground whitespace-nowrap tabular-nums sm:w-[88px] flex-shrink-0">
            #{trabajo.numParte}
          </div>

          <div class="flex-1 min-w-[180px] flex flex-col">
            <span
              class="text-xs font-semibold text-foreground truncate {trabajo.estado === 'Terminado'
                ? 'line-through text-muted-foreground font-medium'
                : ''}"
            >
              {trabajo.descripcionGeneral || "Sin descripción general"}
            </span>
            {#if trabajo.subcontrata}
              <span class="text-[10px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5 flex items-center gap-1 truncate">
                <Handshake class="w-3 h-3 flex-shrink-0" />
                <span>Externalizado: {trabajo.subcontrata}</span>
              </span>
            {/if}
          </div>

          <div class="flex items-center gap-2.5 flex-wrap ml-auto">
            <span class="text-[9px] font-semibold px-2.5 py-1 rounded-lg uppercase tracking-wider bg-muted text-muted-foreground border border-border">
              {trabajo.area}
            </span>

            <span class="text-xs font-semibold text-muted-foreground whitespace-nowrap tabular-nums">
              {trabajo.fechaSalida}
            </span>

            <span
              class="px-2.5 py-1 rounded-xl text-[10px] font-semibold flex items-center gap-1.5 uppercase tracking-wider {coloresEstado[
                trabajo.estado
              ] || coloresEstado['Por hacer']}"
            >
              {#if trabajo.estado === "Terminado"}
                <CheckCircle2 class="w-3 h-3" />
              {:else if trabajo.estado === "Imprimiendo"}
                <Printer class="w-3 h-3 animate-pulse" />
              {:else if trabajo.estado === "Manipulado"}
                <Package class="w-3 h-3" />
              {:else if trabajo.estado === "Urgente"}
                <Flame class="w-3 h-3" />
              {:else}
                <Circle class="w-3 h-3" />
              {/if}
              <span>{trabajo.estado}</span>
            </span>

            <a
              href="/w/{workspace}/parte/{encodeURIComponent(String(trabajo.numParte))}/print"
              target="_blank"
              on:click|stopPropagation
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 text-[10px] font-semibold transition-colors no-underline"
            >
              <Printer class="w-3 h-3" />
              <span>Ficha A3</span>
            </a>

            <ChevronDown
              class="w-4 h-4 text-muted-foreground transition-transform duration-200 {estaAbierto ? 'rotate-180 text-primary' : ''}"
            />
          </div>
        </div>

        {#if estaAbierto}
          <div
            transition:slide={{ duration: 220, easing: cubicOut }}
            class="w-full border-t border-border bg-muted/20 px-5 py-4 flex flex-col space-y-4"
          >
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div class="bg-card border border-border p-3.5 rounded-xl space-y-2">
                <span class="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Responsables
                </span>
                <p class="text-muted-foreground font-medium flex items-center gap-1.5">
                  <User class="w-3.5 h-3.5 text-primary" />
                  <span>Comercial:</span>
                  <span class="text-foreground font-semibold">{trabajo.comercial || "Sin asignar"}</span>
                </p>
                <p class="text-muted-foreground font-medium flex items-center gap-1.5">
                  <Palette class="w-3.5 h-3.5 text-emerald-500" />
                  <span>Diseñador:</span>
                  <span class="text-foreground font-semibold">{trabajo.diseñador || "Sin asignar"}</span>
                </p>
              </div>

              <div class="bg-card border border-border p-3.5 rounded-xl space-y-2">
                <span class="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Producción
                </span>
                <p class="text-muted-foreground font-medium flex items-center gap-1.5">
                  <Layers class="w-3.5 h-3.5 text-primary" />
                  <span>Área:</span>
                  <span class="text-foreground font-semibold uppercase">{trabajo.area}</span>
                </p>
                <p class="text-muted-foreground font-medium flex items-center gap-1.5">
                  <Handshake class="w-3.5 h-3.5 text-amber-500" />
                  <span>Subcontrata:</span>
                  <span class="text-foreground font-semibold">{trabajo.subcontrata || "Producción interna"}</span>
                </p>
              </div>

              <div class="bg-card border border-border p-3.5 rounded-xl space-y-2">
                <span class="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <ListOrdered class="w-3.5 h-3.5" />
                  <span>Desglose de Productos</span>
                </span>
                {#if trabajo.desgloses && trabajo.desgloses.length > 0}
                  <ul class="space-y-1">
                    {#each trabajo.desgloses as d}
                      <li class="flex items-center justify-between gap-2 text-xs">
                        <span class="text-foreground truncate">{d.descripcionProducto}</span>
                        <span class="font-semibold text-primary whitespace-nowrap">{(d.cantidad ?? 0).toLocaleString()} uds</span>
                      </li>
                    {/each}
                  </ul>
                {:else}
                  <p class="text-muted-foreground italic text-[11px]">
                    {trabajo.descripcionGeneral || "Sin líneas de desglose adicionales."}
                  </p>
                {/if}
              </div>
            </div>
          </div>
        {/if}
      </div>
    {:else}
      <div class="bg-card border border-dashed border-border rounded-3xl p-14 text-center text-muted-foreground shadow-xs">
        <FolderOpen class="w-8 h-8 mx-auto mb-2 opacity-35" />
        <p class="text-xs font-semibold">
          No hay órdenes de producción registradas para este cliente en el periodo seleccionado.
        </p>
      </div>
    {/each}
  </div>
</div>

<!-- MODAL DIRECCIONES -->
{#if mostrarModalDirecciones}
  <div
    transition:fade={{ duration: 150 }}
    class="fixed inset-0 bg-background/80 backdrop-blur-xs flex items-center justify-center z-50 p-4"
    on:click|self={cerrarModalDirecciones}
    role="presentation"
  >
    <div
      transition:fly={{ y: 16, duration: 220, easing: cubicOut }}
      class="bg-card text-card-foreground border border-border w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
    >
      <div class="px-6 py-5 border-b border-border flex items-center justify-between">
        <div class="flex items-center gap-2">
          <MapPin class="w-5 h-5 text-primary" />
          <h2 class="text-base font-semibold">Direcciones de {nombreCliente}</h2>
        </div>
        <button
          type="button"
          on:click={cerrarModalDirecciones}
          class="text-muted-foreground hover:text-foreground p-1.5 rounded-xl hover:bg-accent cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <div class="px-6 py-5 overflow-y-auto flex-1 space-y-3">
        {#if errorDirecciones}
          <div class="p-3 bg-rose-500/10 text-rose-600 border border-rose-500/20 rounded-xl font-semibold text-xs">
            {errorDirecciones}
          </div>
        {/if}
        {#if cargandoDirecciones}
          <div class="flex flex-col items-center justify-center py-10 space-y-2 text-muted-foreground">
            <Loader2 class="w-6 h-6 animate-spin" />
            <span class="text-xs">Cargando direcciones...</span>
          </div>
        {:else if direcciones.length === 0}
          <div class="text-center py-10 border border-dashed border-border rounded-2xl text-muted-foreground">
            <MapPin class="w-7 h-7 mx-auto opacity-30 mb-2" />
            <p class="text-xs font-semibold">No hay direcciones registradas para este cliente.</p>
          </div>
        {:else}
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {#each direcciones as dir}
              <div class="p-4 bg-muted/40 border border-border rounded-2xl flex flex-col space-y-1">
                <div class="flex justify-between items-start gap-2">
                  <span class="font-semibold text-xs text-foreground flex-1 break-words">{dir.calle}</span>
                  <div class="flex items-center gap-1.5 flex-shrink-0">
                    <span class="bg-primary/10 text-primary text-[8px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">
                      {dir.pais}
                    </span>
                    {#if confirmandoEliminarId === dir.id}
                      <div class="flex items-center gap-1">
                        <button
                          type="button"
                          on:click={() => eliminarDireccion(dir.id)}
                          disabled={eliminandoDireccionId === dir.id}
                          class="bg-destructive text-destructive-foreground text-[9px] font-bold uppercase px-2 py-0.5 rounded cursor-pointer"
                        >
                          {eliminandoDireccionId === dir.id ? "..." : "Sí"}
                        </button>
                        <button
                          type="button"
                          on:click={() => (confirmandoEliminarId = null)}
                          class="bg-muted text-foreground text-[9px] font-bold uppercase px-2 py-0.5 rounded cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    {:else}
                      <button
                        type="button"
                        on:click={() => (confirmandoEliminarId = dir.id)}
                        class="text-muted-foreground hover:text-destructive p-1 rounded cursor-pointer"
                        title="Eliminar dirección"
                      >
                        <Trash2 class="w-3.5 h-3.5" />
                      </button>
                    {/if}
                  </div>
                </div>
                <span class="text-[11px] text-muted-foreground">
                  {dir.codigoPostal} {dir.ciudad}{dir.provincia ? `, ${dir.provincia}` : ""}
                </span>
                {#if dir.telefono}
                  <span class="text-[11px] text-muted-foreground flex items-center gap-1.5 pt-1">
                    <Phone class="w-3 h-3" />
                    {dir.telefono}
                  </span>
                {/if}
                {#if dir.notas}
                  <span class="text-[10px] text-amber-600 dark:text-amber-400 mt-1 bg-amber-500/10 px-2.5 py-1.5 rounded-xl border border-amber-500/20">
                    <strong>Instrucciones:</strong> {dir.notas}
                  </span>
                {/if}
              </div>
            {/each}
          </div>
        {/if}
      </div>

      <div class="px-6 py-4 bg-muted/30 border-t border-border flex items-center justify-between gap-3">
        <button
          type="button"
          on:click={cerrarModalDirecciones}
          class="px-4 py-2 rounded-xl border border-border font-semibold text-xs text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"
        >
          Cerrar
        </button>
        <button
          type="button"
          on:click={abrirModalNuevaDireccion}
          class="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-xl font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>Añadir Dirección</span>
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- MODAL CREACIÓN DIRECCIÓN -->
{#if mostrarModalNuevaDireccion}
  <div
    transition:fade={{ duration: 150 }}
    class="fixed inset-0 bg-background/85 backdrop-blur-xs flex items-center justify-center z-[60] p-4"
    on:click|self={cerrarModalNuevaDireccion}
    role="presentation"
  >
    <div
      transition:fly={{ y: 16, duration: 220, easing: cubicOut }}
      class="bg-card text-card-foreground border border-border w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
    >
      <div class="px-6 py-5 border-b border-border flex items-center justify-between">
        <div class="flex items-center gap-2">
          <MapPin class="w-5 h-5 text-primary" />
          <h2 class="text-base font-semibold">Nueva Dirección de Entrega</h2>
        </div>
        <button
          type="button"
          on:click={cerrarModalNuevaDireccion}
          class="text-muted-foreground hover:text-foreground p-1.5 rounded-xl hover:bg-accent cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <div class="px-6 py-5 overflow-y-auto flex-1 space-y-4 font-semibold text-xs">
        {#if errorNuevaDireccion}
          <div class="p-3 bg-rose-500/10 text-rose-600 border border-rose-500/20 rounded-xl font-medium">
            {errorNuevaDireccion}
          </div>
        {/if}

        <div class="flex flex-col space-y-1.5">
          <label for="dir-calle" class="text-muted-foreground uppercase tracking-wider text-[10px]">Calle y Número *</label>
          <input
            id="dir-calle"
            type="text"
            bind:value={nuevaDireccion.calle}
            placeholder="Ej: Calle Gran Vía, 12"
            class="p-3 bg-background border border-input rounded-xl outline-none text-xs font-medium focus:border-ring transition-colors"
          />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col space-y-1.5">
            <label for="dir-ciudad" class="text-muted-foreground uppercase tracking-wider text-[10px]">Ciudad *</label>
            <input
              id="dir-ciudad"
              type="text"
              bind:value={nuevaDireccion.ciudad}
              placeholder="Ej: Granada"
              class="p-3 bg-background border border-input rounded-xl outline-none text-xs font-medium focus:border-ring transition-colors"
            />
          </div>
          <div class="flex flex-col space-y-1.5">
            <label for="dir-prov" class="text-muted-foreground uppercase tracking-wider text-[10px]">Provincia</label>
            <input
              id="dir-prov"
              type="text"
              bind:value={nuevaDireccion.provincia}
              placeholder="Ej: Granada"
              class="p-3 bg-background border border-input rounded-xl outline-none text-xs font-medium focus:border-ring transition-colors"
            />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col space-y-1.5">
            <label for="dir-cp" class="text-muted-foreground uppercase tracking-wider text-[10px]">Código Postal *</label>
            <input
              id="dir-cp"
              type="text"
              bind:value={nuevaDireccion.codigoPostal}
              placeholder="Ej: 18001"
              class="p-3 bg-background border border-input rounded-xl outline-none text-xs font-medium focus:border-ring transition-colors"
            />
          </div>
          <div class="flex flex-col space-y-1.5">
            <label for="dir-pais" class="text-muted-foreground uppercase tracking-wider text-[10px]">País</label>
            <input
              id="dir-pais"
              type="text"
              bind:value={nuevaDireccion.pais}
              placeholder="Ej: España"
              class="p-3 bg-background border border-input rounded-xl outline-none text-xs font-medium focus:border-ring transition-colors"
            />
          </div>
        </div>

        <div class="flex flex-col space-y-1.5">
          <label for="dir-tel" class="text-muted-foreground uppercase tracking-wider text-[10px]">Teléfono de Contacto</label>
          <input
            id="dir-tel"
            type="text"
            bind:value={nuevaDireccion.telefono}
            placeholder="Ej: +34 600 000 000"
            class="p-3 bg-background border border-input rounded-xl outline-none text-xs font-medium focus:border-ring transition-colors"
          />
        </div>

        <div class="flex flex-col space-y-1.5">
          <label for="dir-notas" class="text-muted-foreground uppercase tracking-wider text-[10px]">Notas o Instrucciones</label>
          <textarea
            id="dir-notas"
            bind:value={nuevaDireccion.notas}
            placeholder="Ej: Entregar en horario de mañana..."
            rows="3"
            class="p-3 bg-background border border-input rounded-xl outline-none text-xs font-medium focus:border-ring transition-colors resize-none"
          ></textarea>
        </div>
      </div>

      <div class="px-6 py-4 bg-muted/30 border-t border-border flex items-center justify-end gap-3">
        <button
          type="button"
          on:click={cerrarModalNuevaDireccion}
          class="px-4 py-2 rounded-xl border border-border font-semibold text-xs text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="button"
          on:click={guardarNuevaDireccion}
          disabled={guardandoDireccion}
          class="bg-primary text-primary-foreground hover:bg-primary/90 px-5 py-2 rounded-xl font-semibold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {#if guardandoDireccion}
            <Loader2 class="w-3.5 h-3.5 animate-spin" />
            <span>Guardando...</span>
          {:else}
            <span>Guardar Dirección</span>
          {/if}
        </button>
      </div>
    </div>
  </div>
{/if}
