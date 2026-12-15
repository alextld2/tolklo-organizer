<script lang="ts">
  import { X, Printer, Loader2 } from "lucide-svelte";
  import { formatEuro, formatFechaES } from "$lib/fiscal-utils";

  let {
    abierto = false,
    presupuesto = null,
    configuracionFiscal = null,
    onClose
  }: {
    abierto: boolean;
    presupuesto: any;
    configuracionFiscal?: any;
    onClose: () => void;
  } = $props();

  let lineas = $state<any[]>([]);
  let cargando = $state(false);

  $effect(() => {
    if (abierto && presupuesto) {
      cargarDetalle(presupuesto.id);
    }
  });

  async function cargarDetalle(id: number) {
    cargando = true;
    try {
      const res = await fetch(`/api/presupuestos?id=${id}`);
      if (res.ok) {
        const data = await res.json();
        lineas = data.presupuesto?.lineas || [];
      }
    } catch (e) {
      console.error("Error cargando detalle de presupuesto:", e);
    } finally {
      cargando = false;
    }
  }
</script>

{#if abierto && presupuesto}
  <div class="documento-imprimible-overlay fixed inset-0 z-[280] flex items-center justify-center p-2 sm:p-4 bg-background/80 backdrop-blur-xs font-sans animate-fade-in">
    <div class="documento-imprimible-hoja bg-card text-card-foreground border border-border rounded-2xl sm:rounded-3xl p-6 sm:p-10 w-full max-w-4xl shadow-2xl relative max-h-[95vh] overflow-y-auto">
      
      <div class="flex items-center justify-between border-b border-border pb-4 mb-6 print:hidden">
        <div class="flex items-center gap-2">
          <span class="px-2.5 py-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-lg uppercase tracking-wider">
            {presupuesto.codigo}
          </span>
          <span class="px-2.5 py-1 bg-muted text-muted-foreground border border-border text-[10px] font-bold rounded-lg uppercase tracking-wider">
            {presupuesto.estado}
          </span>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            onclick={() => window.print()}
            class="px-3.5 py-1.5 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Printer class="w-4 h-4" />
            <span>Imprimir / Guardar PDF</span>
          </button>
          <button
            type="button"
            onclick={onClose}
            class="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
          >
            <X class="w-5 h-5" />
          </button>
        </div>
      </div>

      <!-- PRESUPUESTO COMERCIAL A4 -->
      <div class="space-y-6 text-foreground print:space-y-4">
        <div class="flex justify-between items-start gap-6 border-b border-border pb-6">
          <div>
            <h2 class="text-xl font-bold tracking-tight text-primary">
              {configuracionFiscal?.razonSocial || "Gráficas Tolkio S.L."}
            </h2>
            <div class="text-xs text-muted-foreground mt-1 space-y-0.5">
              <p><span class="font-semibold text-foreground">NIF:</span> {configuracionFiscal?.nif || "B18928374"}</p>
              <p>{configuracionFiscal?.direccion || "C/ Impresores, 14 - Pol. Ind. Juncaril"}</p>
              <p>{configuracionFiscal?.codigoPostal || "18220"} {configuracionFiscal?.ciudad || "Albolote"} ({configuracionFiscal?.provincia || "Granada"})</p>
              <p>{configuracionFiscal?.email || "administracion@tolkio.es"} · {configuracionFiscal?.telefono || "+34 958 123 456"}</p>
            </div>
          </div>

          <div class="text-right">
            <div class="inline-block bg-primary/5 dark:bg-primary/20 border border-primary/20 px-4 py-2 rounded-2xl">
              <span class="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">Presupuesto</span>
              <span class="text-xl font-mono font-bold text-foreground">{presupuesto.codigo}</span>
            </div>
            <div class="text-[11px] text-muted-foreground mt-2 space-y-0.5">
              <p><span class="font-medium text-foreground">Fecha emisión:</span> {formatFechaES(presupuesto.fechaEmision)}</p>
              {#if presupuesto.fechaValidez}
                <p><span class="font-medium text-foreground">Válido hasta:</span> {formatFechaES(presupuesto.fechaValidez)}</p>
              {/if}
            </div>
          </div>
        </div>

        <div class="bg-muted/30 border border-border/70 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <span class="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block mb-1">Cliente</span>
            <p class="text-sm font-bold text-foreground">{presupuesto.cliente}</p>
            {#if presupuesto.clienteNif}
              <p class="font-mono text-muted-foreground mt-0.5">NIF/CIF: {presupuesto.clienteNif}</p>
            {/if}
            {#if presupuesto.clienteEmail || presupuesto.clienteTelefono}
              <p class="text-muted-foreground mt-0.5">
                {presupuesto.clienteEmail || ""} {presupuesto.clienteTelefono ? `· ${presupuesto.clienteTelefono}` : ""}
              </p>
            {/if}
          </div>

          <div class="sm:text-right">
            <span class="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block mb-1">Dirección / Referencia</span>
            <p class="text-foreground font-medium">{presupuesto.clienteDireccion || "Según ficha de cliente"}</p>
            {#if presupuesto.descripcionGeneral}
              <p class="text-muted-foreground mt-0.5">{presupuesto.descripcionGeneral}</p>
            {/if}
          </div>
        </div>

        <div class="border border-border rounded-2xl overflow-hidden shadow-2xs">
          {#if cargando}
            <div class="p-8 text-center text-muted-foreground flex items-center justify-center gap-2 text-xs">
              <Loader2 class="w-4 h-4 animate-spin" />
              <span>Cargando partidas del presupuesto...</span>
            </div>
          {:else}
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="bg-muted/60 border-b border-border text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  <th class="p-3 pl-4">Concepto / Especificación</th>
                  <th class="p-3 text-right">Cantidad</th>
                  <th class="p-3 text-right">Precio Unit.</th>
                  <th class="p-3 text-right pr-4">Importe</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-border">
                {#each lineas as l}
                  <tr>
                    <td class="p-3 pl-4 font-medium text-foreground">
                      {l.descripcion}
                      {#if l.descuentoPorcentaje && l.descuentoPorcentaje > 0}
                        <span class="text-[10px] text-emerald-600 ml-1">(-{l.descuentoPorcentaje}%)</span>
                      {/if}
                    </td>
                    <td class="p-3 text-right tabular-nums">{(l.cantidad ?? 1).toLocaleString()}</td>
                    <td class="p-3 text-right tabular-nums">{formatEuro(l.precioUnitario)}</td>
                    <td class="p-3 text-right pr-4 font-semibold tabular-nums">{formatEuro(l.totalLinea)}</td>
                  </tr>
                {:else}
                  <tr>
                    <td colspan="4" class="p-4 text-muted-foreground">
                      {presupuesto.descripcionGeneral || "Servicios de producción gráfica"}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          {/if}
        </div>

        <div class="flex flex-col sm:flex-row justify-between items-start gap-4 pt-2">
          <div class="text-xs text-muted-foreground space-y-2 max-w-md">
            {#if presupuesto.notas}
              <div>
                <span class="font-semibold text-foreground block text-[11px]">Especificaciones / Notas:</span>
                <p class="whitespace-pre-line">{presupuesto.notas}</p>
              </div>
            {/if}
            {#if presupuesto.condiciones}
              <div>
                <span class="font-semibold text-foreground block text-[11px]">Condiciones Comerciales:</span>
                <p>{presupuesto.condiciones}</p>
              </div>
            {/if}
          </div>

          <div class="w-full sm:w-72 bg-muted/40 border border-border/70 rounded-2xl p-4 space-y-2 text-xs">
            <div class="flex justify-between text-muted-foreground">
              <span>Base Imponible:</span>
              <span class="font-semibold text-foreground tabular-nums">{formatEuro(presupuesto.baseImponible)}</span>
            </div>
            <div class="flex justify-between text-muted-foreground">
              <span>IVA ({presupuesto.tipoIva}%):</span>
              <span class="font-semibold text-foreground tabular-nums">{formatEuro(presupuesto.cuotaIva)}</span>
            </div>
            {#if presupuesto.cuotaRetencionIrpf > 0}
              <div class="flex justify-between text-rose-600">
                <span>Retención IRPF ({presupuesto.tipoRetencionIrpf}%):</span>
                <span class="font-semibold tabular-nums">-{formatEuro(presupuesto.cuotaRetencionIrpf)}</span>
              </div>
            {/if}
            <div class="border-t border-border pt-2 flex justify-between items-baseline text-sm font-bold text-primary">
              <span>TOTAL OFERTA:</span>
              <span class="text-base tabular-nums">{formatEuro(presupuesto.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
