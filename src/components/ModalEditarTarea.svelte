<script lang="ts">
  import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
  } from "./ui/dialog";
  import { Button } from "./ui/button";
  import { toast } from "./ui/sonner";
  import {
    Select,
    SelectTrigger,
    SelectValue,
    SelectContent,
    SelectItem,
  } from "./ui/select";
  import {
    User,
    Calendar,
    FileText,
    Layers,
    Tag,
    Handshake,
    Plus,
    Trash2,
    Loader2,
    CheckCircle2,
    Printer,
    Package,
    Flame,
    Circle,
    Check,
    Boxes,
    Palette,
    Flag,
    ChevronDown,
    Sliders,
  } from "lucide-svelte";
  import {
    LISTA_COMERCIALES,
    LISTA_DISENADORES,
    LISTA_ESTADOS,
    LISTA_AREAS,
    LISTA_PRIORIDADES,
  } from "../utils/constants";

  type Desglose = {
    descripcionProducto: string;
    cantidad: number | null;
  };

  let {
    open = $bindable(false),
    tarea = null,
    workspace = "produccion",
    listaComerciales = LISTA_COMERCIALES,
    listaAreas = LISTA_AREAS,
    listaEstados = LISTA_ESTADOS,
    onGuardado = (_tareaActualizada: any) => {},
  }: {
    open?: boolean;
    tarea?: any;
    workspace?: string;
    listaComerciales?: string[];
    listaAreas?: string[];
    listaEstados?: string[];
    onGuardado?: (tareaActualizada: any) => void;
  } = $props();

  let cliente = $state("");
  let fechaSalida = $state("");
  let descripcionGeneral = $state("");
  let areasSeleccionadas = $state<string[]>(["DIGITAL"]);
  let area = $derived(areasSeleccionadas.length > 0 ? areasSeleccionadas.join(" / ") : "DIGITAL");
  let estado = $state("Por hacer");
  let prioridad = $state("Normal");
  let comercial = $state("__none__");
  let diseñador = $state("__none__");
  let subcontrata = $state("");
  let desgloses = $state<Desglose[]>([{ descripcionProducto: "", cantidad: null }]);

  // Ficha técnica y logística desplegable
  let mostrarFichaTecnica = $state(false);
  let papelPortada = $state("");
  let colorPortada = $state("");
  let papelInterior = $state("");
  let colorInterior = $state("");
  let grapadoTipo = $state("");
  let barnizUVTipo = $state("");
  let estampingTipo = $state("");
  let laminadoTipo = $state("");
  let tipoEntrega = $state("taller");
  let direccionEntrega = $state("");
  let albaranAnonimo = $state(false);

  let guardando = $state(false);
  let cargandoDetalles = $state(false);

  const ICONOS_ESTADO: Record<string, any> = {
    Terminado: CheckCircle2,
    Imprimiendo: Printer,
    Manipulado: Package,
    Urgente: Flame,
    "Por hacer": Circle,
  };

  function toggleAreaEditar(item: string) {
    const norm = item.toUpperCase();
    if (areasSeleccionadas.includes(norm)) {
      if (areasSeleccionadas.length > 1) {
        areasSeleccionadas = areasSeleccionadas.filter((a) => a !== norm);
      }
    } else {
      areasSeleccionadas = [...areasSeleccionadas, norm];
    }
  }

  $effect(() => {
    if (open && tarea) {
      cliente = tarea.cliente || "";
      fechaSalida = tarea.fechaSalida || "";
      descripcionGeneral = tarea.descripcionGeneral || "";
      const rawAreas = String(tarea.area || "DIGITAL")
        .split("/")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      areasSeleccionadas = rawAreas.length > 0 ? rawAreas : ["DIGITAL"];
      estado = tarea.estado === "Urgente" ? "Por hacer" : (tarea.estado || "Por hacer");
      prioridad = tarea.prioridad || (tarea.estado === "Urgente" ? "Urgente" : "Normal");
      comercial = tarea.comercial || "Sin asignar";
      diseñador = tarea.diseñador || "Sin asignar";
      subcontrata = tarea.subcontrata || "";

      papelPortada = tarea.papelPortada || "";
      colorPortada = tarea.colorPortada || "";
      papelInterior = tarea.papelInterior || "";
      colorInterior = tarea.colorInterior || "";
      grapadoTipo = tarea.grapadoTipo || "";
      barnizUVTipo = tarea.barnizUVTipo || "";
      estampingTipo = tarea.estampingTipo || "";
      laminadoTipo = tarea.laminadoTipo || "";

      let logistica: any = {};
      try {
        if (tarea.acabadosJson) {
          const parsed = JSON.parse(tarea.acabadosJson);
          logistica = parsed?._logistica || {};
        }
      } catch {
        logistica = {};
      }
      tipoEntrega = logistica.tipoEntrega || "taller";
      direccionEntrega = logistica.direccionEntrega || "";
      albaranAnonimo = Boolean(logistica.albaranAnonimo);
      mostrarFichaTecnica = false;

      if (tarea.desgloses && tarea.desgloses.length > 0) {
        desgloses = tarea.desgloses.map((d: any) => ({
          descripcionProducto: d.descripcionProducto || "",
          cantidad: d.cantidad,
        }));
      } else {
        desgloses = [{ descripcionProducto: "", cantidad: null }];
        cargarDesglosesDesdeApi(tarea.numParte);
      }
    }
  });

  async function cargarDesglosesDesdeApi(numParte: number | string) {
    if (!numParte) return;
    cargandoDetalles = true;
    try {
      const res = await fetch(`/api/tarea/${encodeURIComponent(String(numParte))}.json`);
      if (res.ok) {
        const datos = await res.json();
        if (datos.desgloses && datos.desgloses.length > 0) {
          desgloses = datos.desgloses.map((d: any) => ({
            descripcionProducto: d.descripcionProducto || "",
            cantidad: d.cantidad,
          }));
        }
      }
    } catch {
      // mantiene desglose previo
    } finally {
      cargandoDetalles = false;
    }
  }

  function añadirFilaDesglose() {
    desgloses = [...desgloses, { descripcionProducto: "", cantidad: null }];
  }

  function eliminarFilaDesglose(index: number) {
    if (desgloses.length > 1) {
      desgloses = desgloses.filter((_, i) => i !== index);
    } else {
      desgloses = [{ descripcionProducto: "", cantidad: null }];
    }
  }

  async function guardarCambios(e?: Event) {
    if (e) e.preventDefault();
    if (!tarea) return;

    if (!cliente.trim()) {
      toast.error("El nombre del cliente es obligatorio");
      return;
    }

    guardando = true;

    const desglosesLimpios = desgloses
      .map((d) => ({
        descripcionProducto: (d.descripcionProducto || "").trim(),
        cantidad: d.cantidad !== null && d.cantidad !== undefined ? Number(d.cantidad) : null,
      }))
      .filter((d) => d.descripcionProducto !== "");

    const payload = {
      id: tarea.numParte,
      numParte: tarea.numParte,
      workspaceId: workspace,
      cliente: cliente.trim(),
      descripcionGeneral: descripcionGeneral.trim(),
      fechaSalida: fechaSalida || "",
      area,
      estado,
      prioridad,
      comercial: comercial && comercial !== "Sin asignar" && comercial !== "__none__" ? comercial : null,
      diseñador: diseñador && diseñador !== "Sin asignar" && diseñador !== "__none__" ? diseñador : null,
      subcontrata: subcontrata.trim() || null,
      papelPortada: papelPortada.trim() || null,
      colorPortada: colorPortada.trim() || null,
      papelInterior: papelInterior.trim() || null,
      colorInterior: colorInterior.trim() || null,
      grapadoTipo: grapadoTipo.trim() || null,
      barnizUVTipo: barnizUVTipo.trim() || null,
      estampingTipo: estampingTipo.trim() || null,
      laminadoTipo: laminadoTipo.trim() || null,
      tipoEntrega,
      direccionEntrega: direccionEntrega.trim(),
      albaranAnonimo,
      desgloses: desglosesLimpios.length > 0 ? desglosesLimpios : [],
    };

    try {
      const response = await fetch("/api/actualizar-tarea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "No se pudo guardar la tarea en el servidor");
      }

      const resData = await response.json().catch(() => ({}));

      onGuardado({
        ...tarea,
        ...payload,
        ...(resData.acabadosJson ? { acabadosJson: resData.acabadosJson } : {}),
        desgloses: desglosesLimpios.length > 0 ? desglosesLimpios : [],
      });
      toast.success(`Orden #${tarea.numParte} guardada correctamente`);
      open = false;
    } catch (err: any) {
      console.error("Error al actualizar la orden de trabajo:", err);
      toast.error(err.message || "Error al intentar guardar los cambios");
    } finally {
      guardando = false;
    }
  }
</script>

<Dialog bind:open>
  <DialogContent class="max-w-2xl sm:max-w-3xl max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden bg-card border-border shadow-2xl rounded-3xl">
    <div class="px-6 py-5 border-b border-border bg-muted/20 flex-shrink-0">
      <DialogHeader>
        <div class="flex items-center gap-2.5">
          <DialogTitle class="text-xl font-bold tracking-tight text-foreground">
            Editar Orden de Trabajo
          </DialogTitle>
          {#if tarea}
            <span class="px-2 py-0.5 rounded-lg text-xs font-mono font-bold bg-primary/10 text-primary border border-primary/20">
              #{tarea.numParte}
            </span>
          {/if}
        </div>
        <DialogDescription class="text-xs text-muted-foreground mt-1">
          Edita cliente, estado, prioridad, responsables, desglose o especificaciones técnicas.
        </DialogDescription>
      </DialogHeader>
    </div>

    <div class="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-xs">
      <!-- Fila 1: Cliente & Fecha de Salida -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <label for="edit-cliente" class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <User size={13} class="text-primary" /> Cliente
          </label>
          <input
            id="edit-cliente"
            type="text"
            bind:value={cliente}
            placeholder="Nombre del cliente o empresa..."
            class="w-full flex h-10 rounded-xl border border-input bg-background px-3.5 py-2 text-xs font-medium text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          />
        </div>

        <div class="space-y-1.5">
          <label for="edit-fecha" class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Calendar size={13} class="text-primary" /> Fecha de Salida
          </label>
          <input
            id="edit-fecha"
            type="date"
            bind:value={fechaSalida}
            class="w-full flex h-10 rounded-xl border border-input bg-background px-3.5 py-2 text-xs font-medium text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          />
        </div>
      </div>

      <!-- Fila 2: Descripción General -->
      <div class="space-y-1.5">
        <label for="edit-descripcion" class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <FileText size={13} class="text-primary" /> Descripción General
        </label>
        <input
          id="edit-descripcion"
          type="text"
          bind:value={descripcionGeneral}
          placeholder="Descripción del trabajo general (ej: Folletos publicitarios, Revistas...)"
          class="w-full flex h-10 rounded-xl border border-input bg-background px-3.5 py-2 text-xs font-medium text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
        />
      </div>

      <!-- Áreas de producción -->
      <div class="space-y-2 pt-1">
        <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <Layers size={13} class="text-primary" /> Áreas de Producción
        </span>
        <div class="flex flex-wrap gap-1.5">
          {#each listaAreas as a}
            {@const activa = areasSeleccionadas.includes(a.toUpperCase())}
            <button
              type="button"
              onclick={() => toggleAreaEditar(a)}
              class="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer uppercase tracking-wider
                {activa
                  ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground hover:bg-accent'}"
            >
              {a}
            </button>
          {/each}
        </div>
      </div>

      <!-- Fila 3: Estado, Prioridad, Comercial y Diseñador -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
        <div class="space-y-1.5">
          <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <CheckCircle2 size={13} class="text-primary" /> Estado
          </span>
          <Select bind:value={estado}>
            <SelectTrigger class="h-10 rounded-xl">
              <SelectValue placeholder="Estado..." />
            </SelectTrigger>
            <SelectContent>
              {#each listaEstados as est}
                {@const IconoEstado = ICONOS_ESTADO[est] || Circle}
                <SelectItem value={est} label={est}>
                  <div class="flex items-center gap-2">
                    <IconoEstado size={13} class="flex-shrink-0" />
                    <span>{est}</span>
                  </div>
                </SelectItem>
              {/each}
            </SelectContent>
          </Select>
        </div>

        <div class="space-y-1.5">
          <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Flag size={13} class="text-primary" /> Prioridad
          </span>
          <Select bind:value={prioridad}>
            <SelectTrigger class="h-10 rounded-xl">
              <SelectValue placeholder="Prioridad..." />
            </SelectTrigger>
            <SelectContent>
              {#each LISTA_PRIORIDADES as p}
                <SelectItem value={p} label={p}>{p}</SelectItem>
              {/each}
            </SelectContent>
          </Select>
        </div>

        <div class="space-y-1.5">
          <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Tag size={13} class="text-primary" /> Comercial
          </span>
          <Select bind:value={comercial}>
            <SelectTrigger class="h-10 rounded-xl">
              <SelectValue placeholder="Comercial..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Sin asignar" label="Sin asignar">Sin asignar</SelectItem>
              {#each listaComerciales as c}
                <SelectItem value={c} label={c}>{c}</SelectItem>
              {/each}
            </SelectContent>
          </Select>
        </div>

        <div class="space-y-1.5">
          <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Palette size={13} class="text-primary" /> Diseñador
          </span>
          <Select bind:value={diseñador}>
            <SelectTrigger class="h-10 rounded-xl">
              <SelectValue placeholder="Diseñador..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Sin asignar" label="Sin asignar">Sin asignar</SelectItem>
              {#each LISTA_DISENADORES as d}
                <SelectItem value={d} label={d}>{d}</SelectItem>
              {/each}
            </SelectContent>
          </Select>
        </div>
      </div>

      <!-- Subcontrata -->
      <div class="space-y-1.5">
        <label for="edit-subcontrata" class="text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
          <Handshake size={13} class="text-amber-500" /> Taller Externo (Subcontrata)
        </label>
        <input
          id="edit-subcontrata"
          type="text"
          bind:value={subcontrata}
          placeholder="Dejar vacío si es producción interna..."
          class="w-full flex h-10 rounded-xl border border-input bg-background px-3.5 py-2 text-xs font-medium text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
        />
      </div>

      <!-- Líneas de Producción -->
      <div class="space-y-3 pt-2 border-t border-border">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <Boxes size={14} class="text-primary" />
            <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Líneas de Producción / Productos
            </span>
            {#if cargandoDetalles}
              <Loader2 size={12} class="animate-spin text-muted-foreground" />
            {/if}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onclick={añadirFilaDesglose}
            class="h-7 text-[11px] gap-1 rounded-lg border-border hover:bg-accent"
          >
            <Plus size={12} /> Añadir producto
          </Button>
        </div>

        <div class="space-y-2 max-h-44 overflow-y-auto pr-1">
          {#each desgloses as fila, index}
            <div class="flex items-center gap-2 p-2 rounded-xl border border-border/70 bg-muted/20">
              <input
                type="text"
                placeholder="Descripción del producto..."
                bind:value={fila.descripcionProducto}
                class="flex-1 h-9 rounded-lg border border-input bg-background px-3 py-1 text-xs font-medium text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
              <input
                type="number"
                placeholder="Cant."
                bind:value={fila.cantidad}
                min="0"
                class="w-24 h-9 rounded-lg border border-input bg-background px-2.5 py-1 text-xs font-medium text-right text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
              {#if desgloses.length > 1}
                <button
                  type="button"
                  onclick={() => eliminarFilaDesglose(index)}
                  class="h-9 w-9 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                  title="Eliminar producto"
                >
                  <Trash2 size={14} />
                </button>
              {/if}
            </div>
          {/each}
        </div>
      </div>

      <!-- Desplegable de Ficha Técnica y Logística -->
      <div class="border border-border rounded-2xl overflow-hidden bg-muted/20">
        <button
          type="button"
          onclick={() => (mostrarFichaTecnica = !mostrarFichaTecnica)}
          class="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-foreground hover:bg-accent/50 transition-colors cursor-pointer"
        >
          <span class="flex items-center gap-2">
            <Sliders size={14} class="text-primary" />
            <span>Ficha Técnica y Logística (Papel, Tintas, Acabados y Entrega)</span>
          </span>
          <ChevronDown size={15} class="text-muted-foreground transition-transform duration-200 {mostrarFichaTecnica ? 'rotate-180' : ''}" />
        </button>

        {#if mostrarFichaTecnica}
          <div class="p-4 border-t border-border space-y-3.5 bg-card">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label class="block space-y-1">
                <span class="text-[10px] font-semibold uppercase text-muted-foreground">Papel Portada</span>
                <input type="text" bind:value={papelPortada} placeholder="Ej: 300g Estucado Mate" class="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs" />
              </label>
              <label class="block space-y-1">
                <span class="text-[10px] font-semibold uppercase text-muted-foreground">Color Portada / Pantones</span>
                <input type="text" bind:value={colorPortada} placeholder="Ej: 4+4 o 1+0 (Pantone 286 C)" class="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs" />
              </label>
              <label class="block space-y-1">
                <span class="text-[10px] font-semibold uppercase text-muted-foreground">Papel Interior</span>
                <input type="text" bind:value={papelInterior} placeholder="Ej: 135g Estucado Mate" class="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs" />
              </label>
              <label class="block space-y-1">
                <span class="text-[10px] font-semibold uppercase text-muted-foreground">Color Interior</span>
                <input type="text" bind:value={colorInterior} placeholder="Ej: 4+4" class="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs" />
              </label>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label class="block space-y-1">
                <span class="text-[10px] font-semibold uppercase text-muted-foreground">Grapado</span>
                <input type="text" bind:value={grapadoTipo} placeholder="Normal / Omega" class="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-xs" />
              </label>
              <label class="block space-y-1">
                <span class="text-[10px] font-semibold uppercase text-muted-foreground">Barniz UV</span>
                <input type="text" bind:value={barnizUVTipo} placeholder="No / Reserva" class="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-xs" />
              </label>
              <label class="block space-y-1">
                <span class="text-[10px] font-semibold uppercase text-muted-foreground">Estamping</span>
                <input type="text" bind:value={estampingTipo} placeholder="No / Oro" class="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-xs" />
              </label>
              <label class="block space-y-1">
                <span class="text-[10px] font-semibold uppercase text-muted-foreground">Laminado</span>
                <input type="text" bind:value={laminadoTipo} placeholder="1 cara / 2 caras" class="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-xs" />
              </label>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border/60">
              <label class="block space-y-1">
                <span class="text-[10px] font-semibold uppercase text-muted-foreground">Tipo de Entrega</span>
                <select bind:value={tipoEntrega} class="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-xs">
                  <option value="taller">Recogida en taller / almacén</option>
                  <option value="reparto">Reparto propio</option>
                  <option value="envio">Envío mensajería (DHL, Correos...)</option>
                </select>
              </label>
              <label class="block sm:col-span-2 space-y-1">
                <span class="text-[10px] font-semibold uppercase text-muted-foreground">Dirección de Entrega</span>
                <input type="text" bind:value={direccionEntrega} placeholder="Calle, CP, Ciudad..." class="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs" />
              </label>
            </div>

            <label class="inline-flex items-center gap-2 cursor-pointer text-xs text-muted-foreground">
              <input type="checkbox" bind:checked={albaranAnonimo} class="rounded border-input" />
              <span>Marcar como Albarán Anónimo en la Ficha A3</span>
            </label>
          </div>
        {/if}
      </div>
    </div>

    <div class="px-6 py-4 border-t border-border bg-muted/10 flex items-center justify-between flex-shrink-0">
      <Button
        type="button"
        variant="ghost"
        onclick={() => (open = false)}
        disabled={guardando}
        class="text-xs h-9 px-4 rounded-xl"
      >
        Cancelar
      </Button>

      <Button
        type="button"
        onclick={guardarCambios}
        disabled={guardando}
        class="text-xs h-9 px-5 rounded-xl gap-2 font-semibold shadow-xs"
      >
        {#if guardando}
          <Loader2 size={14} class="animate-spin" />
          <span>Guardando...</span>
        {:else}
          <Check size={14} strokeWidth={2.5} />
          <span>Guardar Cambios</span>
        {/if}
      </Button>
    </div>
  </DialogContent>
</Dialog>
