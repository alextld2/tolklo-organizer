<script lang="ts">
  import { X, Printer, Truck, Loader2, EyeOff } from "lucide-svelte";
  import { formatEuro, formatFechaES } from "$lib/fiscal-utils";

  let {
    abierto = false,
    albaran = null,
    configuracionFiscal = null,
    onClose
  }: {
    abierto: boolean;
    albaran: any;
    configuracionFiscal?: any;
    onClose: () => void;
  } = $props();

  let lineas = $state<any[]>([]);
  let cargando = $state(false);
  let modoAnonimo = $state(false);
  let mostrarPrecios = $state(false);

  $effect(() => {
    if (abierto && albaran) {
      cargarDetalle(albaran.id);
    }
  });

  async function cargarDetalle(id: number) {
    cargando = true;
    try {
      const res = await fetch(`/api/albaranes?id=${id}`);
      if (res.ok) {
        const data = await res.json();
        lineas = data.albaran?.lineas || [];
      }
    } catch (e) {
      console.error("Error cargando detalle de albarán:", e);
    } finally {
      cargando = false;
    }
  }
</script>

{#if abierto && albaran}
  <div class="documento-imprimible-overlay fixed inset-0 z-[280] flex items-center justify-center p-2 sm:p-4 bg-background/80 backdrop-blur-xs font-sans animate-fade-in">
    <div class="documento-imprimible-hoja bg-card text-card-foreground border border-border rounded-2xl sm:rounded-3xl p-6 sm:p-10 w-full max-w-4xl shadow-2xl relative max-h-[95vh] overflow-y-auto">
      
      <!-- Barra superior de opciones (no se imprime) -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4 mb-6 print:hidden">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="px-2.5 py-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-lg uppercase tracking-wider">
            {albaran.codigo}
          </span>

          <button
            type="button"
            onclick={() => (modoAnonimo = !modoAnonimo)}
            class="px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors flex items-center gap-1.5 cursor-pointer
              {modoAnonimo ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' : 'bg-muted/60 text-muted-foreground border-border hover:text-foreground'}"
          >
            <EyeOff class="w-3.5 h-3.5" />
            <span>{modoAnonimo ? "Albarán Anónimo ACTIVO" : "Albarán Anónimo (Neutro)"}</span>
          </button>

          <button
            type="button"
            onclick={() => (mostrarPrecios = !mostrarPrecios)}
            class="px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer
              {mostrarPrecios ? 'bg-primary/10 text-primary border-primary/25' : 'bg-muted/60 text-muted-foreground border-border hover:text-foreground'}"
          >
            {mostrarPrecios ? "Con precios (Valorado)" : "Sin precios"}
          </button>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            onclick={() => window.print()}
            class="px-3.5 py-1.5 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Printer class="w-4 h-4" />
            <span>Imprimir / PDF</span>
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

      <!-- ALBARÁN DE ENTREGA A4 -->
      <div class="space-y-6 text-foreground print:space-y-4">
        <div class="flex justify-between items-start gap-6 border-b border-border pb-6">
          <div>
            {#if modoAnonimo}
              <h2 class="text-xl font-bold tracking-tight text-foreground uppercase">
                Nota de Entrega / Expedición Logística
              </h2>
              <p class="text-xs text-muted-foreground mt-1">
                Documento neutro de acompañamiento de mercancía
              </p>
            {:else}
              <h2 class="text-xl font-bold tracking-tight text-primary">
                {configuracionFiscal?.razonSocial || "Gráficas Tolkio S.L."}
              </h2>
              <div class="text-xs text-muted-foreground mt-1 space-y-0.5">
                <p><span class="font-semibold text-foreground">NIF:</span> {configuracionFiscal?.nif || "B18928374"}</p>
                <p>{configuracionFiscal?.direccion || "C/ Impresores, 14 - Pol. Ind. Juncaril"}</p>
                <p>{configuracionFiscal?.codigoPostal || "18220"} {configuracionFiscal?.ciudad || "Albolote"} ({configuracionFiscal?.provincia || "Granada"})</p>
              </div>
            {/if}
          </div>

          <div class="text-right">
            <div class="inline-block bg-primary/5 dark:bg-primary/20 border border-primary/20 px-4 py-2 rounded-2xl">
              <span class="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">Albarán de Entrega</span>
              <span class="text-xl font-mono font-bold text-foreground">{albaran.codigo}</span>
            </div>
            <div class="text-[11px] text-muted-foreground mt-2 space-y-0.5">
              <p><span class="font-medium text-foreground">Fecha expedición:</span> {formatFechaES(albaran.fecha)}</p>
              {#if albaran.numParteTrabajoVinculado}
                <p><span class="font-medium text-foreground">Ref. Parte:</span> #{albaran.numParteTrabajoVinculado}</p>
              {/if}
            </div>
          </div>
        </div>

        <div class="bg-muted/30 border border-border/70 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <span class="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block mb-1">Destinatario</span>
            <p class="text-sm font-bold text-foreground">{albaran.cliente}</p>
            {#if albaran.clienteNif}
              <p class="font-mono text-muted-foreground mt-0.5">NIF/CIF: {albaran.clienteNif}</p>
            {/if}
            {#if albaran.personaContacto}
              <p class="text-muted-foreground mt-0.5">Att: {albaran.personaContacto}</p>
            {/if}
          </div>

          <div class="sm:text-right">
            <span class="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block mb-1">Datos de Envío y Transporte</span>
            <p class="text-foreground font-medium">{albaran.clienteDireccion || "Recogida / Entrega directa"}</p>
            <p class="text-muted-foreground mt-0.5">
              Agencia: <strong class="text-foreground">{albaran.transportista || "Reparto Propio"}</strong> · Bultos: <strong class="text-foreground">{albaran.bultos || 1}</strong>
            </p>
            {#if albaran.numeroSeguimiento}
              <p class="font-mono text-muted-foreground mt-0.5">Tracking: {albaran.numeroSeguimiento}</p>
            {/if}
          </div>
        </div>

        <div class="border border-border rounded-2xl overflow-hidden shadow-2xs">
          {#if cargando}
            <div class="p-8 text-center text-muted-foreground flex items-center justify-center gap-2 text-xs">
              <Loader2 class="w-4 h-4 animate-spin" />
              <span>Cargando mercancía del albarán...</span>
            </div>
          {:else}
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="bg-muted/60 border-b border-border text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  <th class="p-3 pl-4">Descripción del material entregado</th>
                  <th class="p-3 text-right pr-4">Unidades</th>
                  {#if mostrarPrecios}
                    <th class="p-3 text-right">Precio Unit.</th>
                    <th class="p-3 text-right pr-4">Subtotal</th>
                  {/if}
                </tr>
              </thead>
              <tbody class="divide-y divide-border">
                {#each lineas as l}
                  <tr>
                    <td class="p-3 pl-4 font-medium text-foreground">{l.descripcion}</td>
                    <td class="p-3 text-right pr-4 font-semibold tabular-nums">{(l.cantidad ?? 1).toLocaleString()}</td>
                    {#if mostrarPrecios}
                      <td class="p-3 text-right tabular-nums">{formatEuro(l.precioUnitario)}</td>
                      <td class="p-3 text-right pr-4 font-semibold tabular-nums">{formatEuro(l.totalLinea)}</td>
                    {/if}
                  </tr>
                {:else}
                  <tr>
                    <td colspan={mostrarPrecios ? 4 : 2} class="p-4 text-muted-foreground">
                      {albaran.notas || "Material impreso empaquetado"}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          {/if}
        </div>

        {#if mostrarPrecios}
          <div class="flex justify-end">
            <div class="w-64 bg-muted/40 border border-border rounded-2xl p-4 space-y-1.5 text-xs">
              <div class="flex justify-between text-muted-foreground">
                <span>Base Imponible:</span>
                <span class="font-semibold text-foreground">{formatEuro(albaran.baseImponible)}</span>
              </div>
              <div class="border-t border-border pt-1.5 flex justify-between font-bold text-foreground text-sm">
                <span>Total (IVA incl.):</span>
                <span>{formatEuro(albaran.total)}</span>
              </div>
            </div>
          </div>
        {/if}

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6">
          <div class="border border-border rounded-2xl p-4 min-h-[100px] text-xs">
            <span class="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">Observaciones de Entrega</span>
            <p class="text-muted-foreground">{albaran.notas || "Mercancía revisada y embalada en planta."}</p>
          </div>

          <div class="border-2 border-dashed border-border rounded-2xl p-4 min-h-[100px] flex flex-col justify-between text-xs">
            <span class="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Recibí Conforme (Nombre, DNI, Fecha y Firma)</span>
            <span class="text-[10px] text-muted-foreground/60">Sello del destinatario</span>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
