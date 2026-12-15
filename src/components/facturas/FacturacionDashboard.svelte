<script lang="ts">
  import {
    Receipt,
    Plus,
    Search,
    ShieldCheck,
    Lock,
    Building2,
    Eye,
    CheckCircle2,
    Clock,
    Coins,
    FileCheck2,
    Trash2,
    RotateCcw,
  } from "lucide-svelte";
  import { formatEuro, formatFechaES } from "$lib/fiscal-utils";
  import NuevaFacturaModal from "./NuevaFacturaModal.svelte";
  import DetalleFacturaModal from "./DetalleFacturaModal.svelte";
  import ConfiguracionFiscalModal from "./ConfiguracionFiscalModal.svelte";
  import { Toaster, toast } from "../ui/sonner";

  let {
    facturasIniciales = [],
    configuracionFiscal = null,
    workspace = "produccion",
  }: {
    facturasIniciales: any[];
    configuracionFiscal: any;
    workspace: string;
  } = $props();

  let facturas = $state<any[]>([]);
  let config = $state<any>(null);

  $effect(() => {
    facturas = facturasIniciales;
  });

  $effect(() => {
    config = configuracionFiscal;
  });

  let modalNuevaAbierto = $state(false);
  let modalConfigAbierto = $state(false);
  let facturaSeleccionada = $state<any>(null);
  let modalDetalleAbierto = $state(false);
  let facturaConfirmarSello = $state<any>(null);

  let filtroEstado = $state("TODOS");
  let textoBusqueda = $state("");
  let procesandoId = $state<number | null>(null);

  let totalFacturado = $derived(
    facturas
      .filter((f) => f.estado !== "Anulada")
      .reduce((acc, f) => acc + (Number(f.totalFactura) || 0), 0),
  );

  let ivaAcumulado = $derived(
    facturas
      .filter((f) => f.estado !== "Anulada")
      .reduce((acc, f) => acc + (Number(f.cuotaIva) || 0), 0),
  );

  let facturasSelladas = $derived(
    facturas.filter((f) => f.bloqueada && f.huellaHash).length,
  );

  let pendientesCobro = $derived(
    facturas.filter((f) => f.estado === "Emitida").length,
  );

  let facturasFiltradas = $derived(
    facturas.filter((f) => {
      const coincideFiltro =
        filtroEstado === "TODOS" || f.estado === filtroEstado;
      const q = textoBusqueda.trim().toLowerCase();
      const coincideTexto =
        !q ||
        (f.numeroFacturaCompleto &&
          f.numeroFacturaCompleto.toLowerCase().includes(q)) ||
        (f.cliente && f.cliente.toLowerCase().includes(q)) ||
        (f.clienteNif && f.clienteNif.toLowerCase().includes(q)) ||
        (f.huellaHash && f.huellaHash.toLowerCase().includes(q));
      return coincideFiltro && coincideTexto;
    }),
  );

  async function recargarFacturas() {
    try {
      const [resFacturas, resCfg] = await Promise.all([
        fetch(`/api/facturas?workspace=${workspace}`),
        fetch(`/api/facturas/configuracion?workspace=${workspace}`),
      ]);
      if (resFacturas.ok) {
        const data = await resFacturas.json();
        facturas = data.facturas || [];
      }
      if (resCfg.ok) {
        const dataCfg = await resCfg.json();
        config = dataCfg.configuracion || null;
      }
    } catch (e) {
      console.error("Error recargando facturas:", e);
    }
  }

  async function ejecutarSellarVerifactu() {
    if (!facturaConfirmarSello) return;
    const id = facturaConfirmarSello.id;
    procesandoId = id;
    try {
      const res = await fetch("/api/facturas/emitir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ facturaId: id }),
      });

      const data = await res.json();
      if (res.ok) {
        facturaConfirmarSello = null;
        toast.success(
          `Factura ${data.numeroFacturaCompleto} sellada con huella Veri*factu`,
        );
        await recargarFacturas();
      } else {
        toast.error(data.error || "Error al sellar factura");
      }
    } catch (e: any) {
      toast.error(e.message || "Error de red al sellar factura");
    } finally {
      procesandoId = null;
    }
  }

  async function cambiarEstadoCobro(
    factura: any,
    nuevoEstado: "Cobrada" | "Emitida",
  ) {
    procesandoId = factura.id;
    try {
      const res = await fetch("/api/facturas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ facturaId: factura.id, nuevoEstado }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(
          nuevoEstado === "Cobrada"
            ? `Factura ${factura.numeroFacturaCompleto} marcada como Cobrada`
            : `Factura ${factura.numeroFacturaCompleto} marcada pendiente de cobro`,
        );
        await recargarFacturas();
      } else {
        toast.error(data.error || "No se pudo actualizar el estado");
      }
    } catch (e: any) {
      toast.error(e.message || "Error de conexión");
    } finally {
      procesandoId = null;
    }
  }

  async function eliminarBorrador(factura: any) {
    procesandoId = factura.id;
    try {
      const res = await fetch(`/api/facturas?id=${factura.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Borrador ${factura.numeroFacturaCompleto} eliminado`);
        await recargarFacturas();
      } else {
        toast.error(data.error || "No se pudo eliminar el borrador");
      }
    } catch (e: any) {
      toast.error(e.message || "Error al eliminar borrador");
    } finally {
      procesandoId = null;
    }
  }

  function abrirDetalle(f: any) {
    facturaSeleccionada = f;
    modalDetalleAbierto = true;
  }

  function getBadgeClass(estado: string) {
    switch (estado) {
      case "Cobrada":
        return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20";
      case "Emitida":
        return "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20";
      case "Anulada":
        return "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20";
      default:
        return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20";
    }
  }
</script>

<div class="space-y-6">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <div class="flex items-center gap-2 mb-1">
        <h1 class="text-2xl font-bold tracking-tight text-foreground">
          Facturación Fiscal
        </h1>
        <span
          class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1 uppercase tracking-wider"
        >
          <ShieldCheck class="w-3 h-3" />
          VERI*FACTU
        </span>
      </div>
      <p class="text-xs text-muted-foreground">
        Emisión, control de cobros y encadenamiento criptográfico conforme al RD
        1007/2023.
      </p>
    </div>

    <div class="flex items-center gap-2 flex-wrap">
      <button
        type="button"
        onclick={() => (modalConfigAbierto = true)}
        class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-card hover:bg-accent text-foreground text-xs font-semibold rounded-xl border border-border transition-colors cursor-pointer"
      >
        <Building2 class="w-4 h-4 text-muted-foreground" />
        <span>Datos Emisor Fiscal</span>
      </button>

      <button
        type="button"
        onclick={() => (modalNuevaAbierto = true)}
        class="inline-flex items-center justify-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-xl hover:bg-primary/90 transition-all shadow-xs cursor-pointer select-none"
      >
        <Plus class="w-4 h-4" />
        <span>Nueva Factura</span>
      </button>
    </div>
  </div>

  <!-- Métricas KPI -->
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
    <div class="bg-card border border-border/70 rounded-2xl p-4 shadow-2xs">
      <div class="flex items-center justify-between">
        <span
          class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider"
        >
          Facturación Total
        </span>
        <div
          class="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center"
        >
          <Coins class="w-4 h-4" />
        </div>
      </div>
      <div class="mt-2 flex items-baseline gap-2">
        <span class="text-2xl font-bold tracking-tight text-foreground">
          {formatEuro(totalFacturado)}
        </span>
      </div>
      <p class="text-[10px] text-muted-foreground mt-1">
        {facturas.length} facturas registradas
      </p>
    </div>

    <div class="bg-card border border-border/70 rounded-2xl p-4 shadow-2xs">
      <div class="flex items-center justify-between">
        <span
          class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider"
        >
          IVA Repercutido
        </span>
        <div
          class="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center"
        >
          <Receipt class="w-4 h-4" />
        </div>
      </div>
      <div class="mt-2 flex items-baseline gap-2">
        <span class="text-2xl font-bold tracking-tight text-foreground">
          {formatEuro(ivaAcumulado)}
        </span>
      </div>
      <p class="text-[10px] text-muted-foreground mt-1">
        Cuota IVA para Modelo 303
      </p>
    </div>

    <div class="bg-card border border-border/70 rounded-2xl p-4 shadow-2xs">
      <div class="flex items-center justify-between">
        <span
          class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider"
        >
          Selladas Veri*factu
        </span>
        <div
          class="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center"
        >
          <FileCheck2 class="w-4 h-4" />
        </div>
      </div>
      <div class="mt-2 flex items-baseline gap-2">
        <span class="text-2xl font-bold tracking-tight text-foreground">
          {facturasSelladas}
        </span>
      </div>
      <p class="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1">
        Inalterables con QR AEAT
      </p>
    </div>

    <div class="bg-card border border-border/70 rounded-2xl p-4 shadow-2xs">
      <div class="flex items-center justify-between">
        <span
          class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider"
        >
          Pendientes de Cobro
        </span>
        <div
          class="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center"
        >
          <Clock class="w-4 h-4" />
        </div>
      </div>
      <div class="mt-2 flex items-baseline gap-2">
        <span class="text-2xl font-bold tracking-tight text-foreground">
          {pendientesCobro}
        </span>
      </div>
      <p class="text-[10px] text-amber-600 dark:text-amber-400 mt-1">
        Emitidas pendientes de cobro
      </p>
    </div>
  </div>

  <!-- Barra de Filtros y Búsqueda -->
  <div
    class="flex flex-col sm:flex-row items-center justify-between gap-3 bg-card border border-border/70 p-3 rounded-2xl shadow-2xs"
  >
    <div class="relative w-full sm:w-80">
      <Search
        class="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
      />
      <input
        type="text"
        placeholder="Buscar por nº factura, cliente o NIF..."
        bind:value={textoBusqueda}
        class="w-full bg-muted/40 border border-border rounded-xl pl-9 pr-3 py-1.5 text-xs font-medium text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
      />
    </div>

    <div
      class="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0"
    >
      {#each ["TODOS", "Emitida", "Cobrada", "Borrador"] as st}
        <button
          type="button"
          onclick={() => (filtroEstado = st)}
          class="px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap {filtroEstado ===
          st
            ? 'bg-primary text-primary-foreground shadow-2xs'
            : 'text-muted-foreground hover:text-foreground hover:bg-accent'}"
        >
          {st}
        </button>
      {/each}
    </div>
  </div>

  <!-- Tabla de Facturas -->
  <div
    class="border border-border/70 rounded-2xl overflow-hidden bg-card shadow-2xs"
  >
    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse text-xs">
        <thead>
          <tr
            class="bg-muted/40 border-b border-border text-[10px] font-bold text-muted-foreground uppercase tracking-wider"
          >
            <th class="p-3.5 pl-5">Nº Factura</th>
            <th class="p-3.5">Cliente / NIF</th>
            <th class="p-3.5">Fecha</th>
            <th class="p-3.5 text-right">Base</th>
            <th class="p-3.5 text-right">Total</th>
            <th class="p-3.5 text-center">Huella SHA-256</th>
            <th class="p-3.5 text-center">Estado</th>
            <th class="p-3.5 text-right pr-5">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each facturasFiltradas as factura}
            <tr class="hover:bg-accent/30 transition-colors">
              <td class="p-3.5 pl-5">
                <div class="flex items-center gap-1.5">
                  <span class="font-bold text-foreground font-mono">
                    {factura.numeroFacturaCompleto}
                  </span>
                  <span
                    class="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-muted border border-border text-muted-foreground"
                  >
                    {factura.tipoFactura || "F1"}
                  </span>
                </div>
              </td>
              <td class="p-3.5">
                <div class="flex flex-col">
                  <span class="font-semibold text-foreground">
                    {factura.cliente}
                  </span>
                  <span class="text-[10px] text-muted-foreground font-mono">
                    {factura.clienteNif}
                  </span>
                </div>
              </td>
              <td class="p-3.5 text-muted-foreground font-medium tabular-nums">
                {formatFechaES(factura.fechaExpedicion)}
              </td>
              <td
                class="p-3.5 text-right font-medium text-muted-foreground tabular-nums"
              >
                {formatEuro(factura.baseImponible)}
              </td>
              <td class="p-3.5 text-right tabular-nums">
                <span
                  class="font-bold text-foreground bg-muted/60 px-2 py-1 rounded-md border border-border"
                >
                  {formatEuro(factura.totalFactura)}
                </span>
              </td>
              <td class="p-3.5 text-center">
                {#if factura.huellaHash}
                  <span
                    class="inline-flex items-center gap-1 font-mono text-[9px] px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                    title={factura.huellaHash}
                  >
                    <Lock class="w-2.5 h-2.5" />
                    <span>
                      {factura.huellaHash.substring(
                        0,
                        6,
                      )}…{factura.huellaHash.substring(
                        factura.huellaHash.length - 4,
                      )}
                    </span>
                  </span>
                {:else}
                  <span class="text-[10px] text-muted-foreground italic">
                    Sin sellar
                  </span>
                {/if}
              </td>
              <td class="p-3.5 text-center">
                <span
                  class="text-[10px] font-bold px-2 py-0.5 rounded-md border uppercase tracking-wider {getBadgeClass(
                    factura.estado,
                  )}"
                >
                  {factura.estado}
                </span>
              </td>
              <td class="p-3.5 text-right pr-5">
                <div class="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onclick={() => abrirDetalle(factura)}
                    class="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-muted/60 hover:bg-accent border border-border transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Eye class="w-3 h-3" />
                    <span>Ver / PDF</span>
                  </button>

                  {#if !factura.bloqueada}
                    <button
                      type="button"
                      disabled={procesandoId === factura.id}
                      onclick={() => (facturaConfirmarSello = factura)}
                      class="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 border border-emerald-500/30 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Lock class="w-3 h-3" />
                      <span>Sellar</span>
                    </button>

                    <button
                      type="button"
                      disabled={procesandoId === factura.id}
                      onclick={() => eliminarBorrador(factura)}
                      title="Eliminar borrador provisional"
                      class="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg border border-border/80 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  {:else if factura.estado === "Emitida"}
                    <button
                      type="button"
                      disabled={procesandoId === factura.id}
                      onclick={() => cambiarEstadoCobro(factura, "Cobrada")}
                      class="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 class="w-3 h-3" />
                      <span>Cobrada</span>
                    </button>
                  {:else if factura.estado === "Cobrada"}
                    <button
                      type="button"
                      disabled={procesandoId === factura.id}
                      onclick={() => cambiarEstadoCobro(factura, "Emitida")}
                      title="Marcar nuevamente como pendiente de cobro"
                      class="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg border border-border transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw class="w-3.5 h-3.5" />
                    </button>
                  {/if}
                </div>
              </td>
            </tr>
          {:else}
            <tr>
              <td colspan="8" class="p-12 text-center text-muted-foreground">
                <Receipt class="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p class="text-xs font-semibold">No se encontraron facturas</p>
                <p class="text-[11px] text-muted-foreground mt-0.5">
                  Genera tu primera factura o convierte un presupuesto o
                  albarán.
                </p>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>
</div>

<!-- Confirmación limpia de Sello Veri*factu -->
{#if facturaConfirmarSello}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs font-sans"
  >
    <div
      class="bg-card text-card-foreground border border-border rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4"
    >
      <div class="flex items-center gap-3">
        <div
          class="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center flex-shrink-0"
        >
          <Lock class="w-5 h-5" />
        </div>
        <div>
          <h3 class="text-base font-bold text-foreground">
            ¿Sellar y emitir factura oficial?
          </h3>
          <p class="text-xs text-muted-foreground">
            {facturaConfirmarSello.numeroFacturaCompleto} · {facturaConfirmarSello.cliente}
          </p>
        </div>
      </div>
      <p class="text-xs text-muted-foreground leading-relaxed">
        Se generará la huella SHA-256 encadenada y el código QR verificable de
        la AEAT. Una vez sellada, quedará bloqueada contra modificaciones
        conforme a la Ley Antifraude.
      </p>
      <div class="flex justify-end gap-2 pt-2 border-t border-border">
        <button
          type="button"
          onclick={() => (facturaConfirmarSello = null)}
          class="px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground rounded-xl cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={procesandoId === facturaConfirmarSello.id}
          onclick={ejecutarSellarVerifactu}
          class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
        >
          {procesandoId === facturaConfirmarSello.id
            ? "Sellando..."
            : "Emitir y Sellar"}
        </button>
      </div>
    </div>
  </div>
{/if}

<NuevaFacturaModal
  abierto={modalNuevaAbierto}
  {workspace}
  onClose={() => (modalNuevaAbierto = false)}
  onCreated={recargarFacturas}
/>

<DetalleFacturaModal
  abierto={modalDetalleAbierto}
  factura={facturaSeleccionada}
  configuracionFiscal={config}
  onClose={() => (modalDetalleAbierto = false)}
/>

<ConfiguracionFiscalModal
  abierto={modalConfigAbierto}
  {workspace}
  configuracionInicial={config}
  onClose={() => (modalConfigAbierto = false)}
  onSaved={recargarFacturas}
/>

<Toaster position="bottom-right" richColors />
