<script lang="ts">
  import { X, Printer, ShieldCheck, Lock, Loader2 } from "lucide-svelte";
  import { formatEuro, formatFechaES } from "$lib/fiscal-utils";
  import QRCode from "qrcode";

  let {
    abierto = false,
    factura = null,
    configuracionFiscal = null,
    onClose
  }: {
    abierto: boolean;
    factura: any;
    configuracionFiscal: any;
    onClose: () => void;
  } = $props();

  let lineas = $state<any[]>([]);
  let cargandoLineas = $state(false);
  let qrSvgHtml = $state<string>("");

  $effect(() => {
    if (factura && abierto) {
      cargarLineasYQr(factura);
    }
  });

  async function cargarLineasYQr(fac: any) {
    cargandoLineas = true;
    qrSvgHtml = "";

    // Generar QR real escaneable de la AEAT si existe qrPayload
    if (fac.qrPayload) {
      try {
        qrSvgHtml = await QRCode.toString(fac.qrPayload, {
          type: "svg",
          margin: 1,
          color: { dark: "#111111", light: "#FFFFFF" }
        });
      } catch (e) {
        console.error("Error generando QR Veri*factu:", e);
      }
    }

    try {
      const res = await fetch(`/api/facturas?id=${fac.id}`);
      if (res.ok) {
        const data = await res.json();
        const lineasDB = data.factura?.lineas || [];
        if (lineasDB.length > 0) {
          lineas = lineasDB;
        } else {
          lineas = [
            {
              descripcion: fac.notas || "Trabajos de impresión y producción gráfica",
              cantidad: 1,
              precioUnitario: fac.baseImponible,
              descuentoPorcentaje: 0,
              totalLinea: fac.baseImponible
            }
          ];
        }
      }
    } catch (e) {
      console.error("Error cargando líneas de factura:", e);
    } finally {
      cargandoLineas = false;
    }
  }

  function imprimir() {
    window.print();
  }
</script>

{#if abierto && factura}
  <div class="documento-imprimible-overlay fixed inset-0 z-[280] flex items-center justify-center p-2 sm:p-4 bg-background/80 backdrop-blur-xs font-sans animate-fade-in">
    <div class="documento-imprimible-hoja bg-card text-card-foreground border border-border rounded-2xl sm:rounded-3xl p-6 sm:p-10 w-full max-w-4xl shadow-2xl relative max-h-[95vh] overflow-y-auto">
      
      <!-- Barra superior no imprimible -->
      <div class="flex items-center justify-between border-b border-border pb-4 mb-6 print:hidden">
        <div class="flex items-center gap-2.5 flex-wrap">
          <span class="px-2.5 py-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-lg uppercase tracking-wider">
            {factura.numeroFacturaCompleto}
          </span>
          {#if factura.bloqueada}
            <span class="px-2.5 py-1 bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 text-[10px] font-bold rounded-lg flex items-center gap-1 uppercase tracking-wider">
              <Lock class="w-3 h-3" />
              Sello Veri*factu Activo
            </span>
          {:else}
            <span class="px-2.5 py-1 bg-amber-500/10 text-amber-600 border border-amber-500/20 text-[10px] font-bold rounded-lg uppercase tracking-wider">
              Borrador provisional
            </span>
          {/if}
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            onclick={imprimir}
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

      <!-- FACTURA FORMAL A4 -->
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
              <span class="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">Factura</span>
              <span class="text-xl font-mono font-bold text-foreground">{factura.numeroFacturaCompleto}</span>
            </div>
            <div class="text-[11px] text-muted-foreground mt-2 space-y-0.5">
              <p><span class="font-medium text-foreground">Fecha expedición:</span> {formatFechaES(factura.fechaExpedicion)} {factura.horaExpedicion ? `(${factura.horaExpedicion})` : ''}</p>
              {#if factura.fechaVencimiento}
                <p><span class="font-medium text-foreground">Vencimiento:</span> {formatFechaES(factura.fechaVencimiento)}</p>
              {/if}
              <p><span class="font-medium text-foreground">Forma de pago:</span> {factura.formaPago || "Transferencia"}</p>
            </div>
          </div>
        </div>

        <div class="bg-muted/30 border border-border/70 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span class="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block mb-1">Destinatario / Receptor</span>
            <p class="text-sm font-bold text-foreground">{factura.cliente}</p>
            <p class="text-xs font-mono font-semibold text-foreground mt-0.5"><span class="text-muted-foreground">NIF/CIF:</span> {factura.clienteNif}</p>
            {#if factura.clienteEmail}
              <p class="text-xs text-muted-foreground">{factura.clienteEmail}</p>
            {/if}
          </div>

          <div class="sm:text-right">
            <span class="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block mb-1">Dirección Fiscal Receptor</span>
            <p class="text-xs text-foreground font-medium">{factura.clienteDireccion || "Sin especificar"}</p>
            <p class="text-xs text-muted-foreground">
              {factura.clienteCodigoPostal || ""} {factura.clienteCiudad || ""} {factura.clienteProvincia ? `(${factura.clienteProvincia})` : ""}
            </p>
            <p class="text-xs text-muted-foreground">{factura.clientePais || "España"}</p>
          </div>
        </div>

        <div class="border border-border rounded-2xl overflow-hidden shadow-2xs">
          {#if cargandoLineas}
            <div class="p-8 text-center text-muted-foreground flex items-center justify-center gap-2 text-xs">
              <Loader2 class="w-4 h-4 animate-spin" />
              <span>Cargando conceptos de la factura...</span>
            </div>
          {:else}
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="bg-muted/60 border-b border-border text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  <th class="p-3 pl-4">Descripción del concepto</th>
                  <th class="p-3 text-right">Cantidad</th>
                  <th class="p-3 text-right">Precio Unit.</th>
                  <th class="p-3 text-right pr-4">Total</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-border">
                {#each lineas as linea}
                  <tr>
                    <td class="p-3 pl-4 font-medium text-foreground">
                      {linea.descripcion}
                      {#if linea.descuentoPorcentaje && linea.descuentoPorcentaje > 0}
                        <span class="text-[10px] text-emerald-600 ml-1">(-{linea.descuentoPorcentaje}%)</span>
                      {/if}
                    </td>
                    <td class="p-3 text-right tabular-nums">{linea.cantidad}</td>
                    <td class="p-3 text-right tabular-nums">{formatEuro(linea.precioUnitario)}</td>
                    <td class="p-3 text-right pr-4 font-semibold tabular-nums">{formatEuro(linea.totalLinea)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          {/if}
        </div>

        <div class="flex flex-col sm:flex-row justify-between items-start gap-4 pt-2">
          <div class="text-xs text-muted-foreground space-y-1 max-w-sm">
            {#if factura.cuentaBancaria}
              <p><span class="font-semibold text-foreground">IBAN de Cobro:</span> <span class="font-mono">{factura.cuentaBancaria}</span></p>
            {/if}
            {#if factura.notas}
              <p><span class="font-semibold text-foreground">Observaciones:</span> {factura.notas}</p>
            {/if}
          </div>

          <div class="w-full sm:w-72 bg-muted/40 border border-border/70 rounded-2xl p-4 space-y-2 text-xs">
            <div class="flex justify-between text-muted-foreground">
              <span>Base Imponible:</span>
              <span class="font-semibold text-foreground tabular-nums">{formatEuro(factura.baseImponible)}</span>
            </div>
            <div class="flex justify-between text-muted-foreground">
              <span>IVA ({factura.tipoIva}%):</span>
              <span class="font-semibold text-foreground tabular-nums">{formatEuro(factura.cuotaIva)}</span>
            </div>
            {#if factura.cuotaRetencionIrpf > 0}
              <div class="flex justify-between text-rose-600">
                <span>Retención IRPF ({factura.tipoRetencionIrpf}%):</span>
                <span class="font-semibold tabular-nums">-{formatEuro(factura.cuotaRetencionIrpf)}</span>
              </div>
            {/if}
            <div class="border-t border-border pt-2 flex justify-between items-baseline text-sm font-bold text-primary">
              <span>TOTAL FACTURA:</span>
              <span class="text-base tabular-nums">{formatEuro(factura.totalFactura)}</span>
            </div>
          </div>
        </div>

        <!-- BLOQUE NORMATIVO VERI*FACTU CON QR ESCANEABLE REAL -->
        <div class="mt-8 pt-4 border-t-2 border-dashed border-border flex flex-col sm:flex-row items-center gap-5 bg-card/60 p-4 rounded-2xl border">
          <div class="w-28 h-28 bg-white p-2 rounded-xl border border-border flex flex-col items-center justify-center flex-shrink-0 shadow-2xs">
            {#if qrSvgHtml}
              <div class="w-20 h-20 [&>svg]:w-full [&>svg]:h-full">
                {@html qrSvgHtml}
              </div>
              <span class="text-[7.5px] font-bold text-gray-800 tracking-tight uppercase mt-0.5">QR VERI*FACTU</span>
            {:else}
              <div class="text-center px-1">
                <Lock class="w-5 h-5 text-gray-400 mx-auto mb-1" />
                <span class="text-[8px] font-bold text-gray-500 uppercase leading-tight block">Pendiente de sello</span>
              </div>
            {/if}
          </div>

          <div class="flex-1 text-[10px] space-y-1 min-w-0">
            <div class="flex items-center gap-1.5 text-foreground font-bold uppercase tracking-wider">
              <ShieldCheck class="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>Factura Verificable en la Sede Electrónica de la AEAT</span>
            </div>

            <p class="text-muted-foreground leading-relaxed">
              Documento expedido mediante Sistema Informático de Facturación (SIF) garantizado conforme al <span class="font-semibold text-foreground">Real Decreto 1007/2023</span> y la <span class="font-semibold text-foreground">Ley 11/2021 Antifraude</span>.
            </p>

            <div class="bg-muted/50 p-2 rounded-lg font-mono text-[9px] text-muted-foreground border border-border space-y-0.5 break-all">
              <p><span class="font-semibold text-foreground">Huella SHA-256:</span> {factura.huellaHash || "NO EMITIDA AÚN (BORRADOR)"}</p>
              {#if factura.huellaHashAnterior}
                <p><span class="font-semibold text-foreground">Huella Anterior:</span> {factura.huellaHashAnterior}</p>
              {:else if factura.primerRegistro}
                <p><span class="font-semibold text-emerald-600">Primer Registro de la Serie (Inicio de Cadena)</span></p>
              {/if}
              <p><span class="font-semibold text-foreground">Software:</span> {factura.sistemaInformatico || "Tolkio Organizer v1.0"} · Inalterabilidad certificada</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
