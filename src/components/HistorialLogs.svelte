<script lang="ts">
  import {
    LockOpen,
    ArrowLeftRight,
    Trash2,
    PlusCircle,
    History,
    User,
  } from "lucide-svelte";

  export let logs: Array<{
    id: number;
    fecha: string;
    usuario: string;
    tipo: string;
    accion: string;
    detalles: string;
  }> = [];

  function normalizarTipo(
    tipo: string,
  ): "auth" | "update" | "delete" | "create" {
    const t = String(tipo || "update")
      .toLowerCase()
      .trim();
    if (t === "auth") return "auth";
    if (t === "create" || t === "crear") return "create";
    if (t === "delete" || t === "borrar" || t === "security_alert")
      return "delete";
    return "update";
  }

  const tipoIcono: Record<string, any> = {
    auth: LockOpen,
    update: ArrowLeftRight,
    delete: Trash2,
    create: PlusCircle,
  };

  const tipoEstilos: Record<
    string,
    { bg: string; texto: string; borde: string }
  > = {
    auth: {
      bg: "bg-blue-50 dark:bg-blue-500/10",
      texto: "text-blue-600 dark:text-blue-400",
      borde: "border-blue-100 dark:border-blue-500/20",
    },
    update: {
      bg: "bg-amber-50 dark:bg-amber-500/10",
      texto: "text-amber-600 dark:text-amber-400",
      borde: "border-amber-100 dark:border-amber-500/20",
    },
    delete: {
      bg: "bg-red-50 dark:bg-red-500/10",
      texto: "text-red-600 dark:text-red-400",
      borde: "border-red-100 dark:border-red-500/20",
    },
    create: {
      bg: "bg-emerald-50 dark:bg-emerald-500/10",
      texto: "text-emerald-600 dark:text-emerald-400",
      borde: "border-emerald-100 dark:border-emerald-500/20",
    },
  };

  function formatearFecha(fechaStr: string) {
    const d = new Date(fechaStr);
    return d.toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }
</script>

<div
  class="w-full bg-card text-card-foreground border border-border rounded-3xl p-6 shadow-xs flex flex-col h-full font-sans"
>
  <div class="mb-6">
    <h3 class="text-sm font-semibold text-foreground tracking-tight">
      Registro de Actividad
    </h3>
    <p class="text-[11px] text-muted-foreground mt-0.5">
      Auditoría en tiempo real de accesos, creaciones, cambios y borrados del
      espacio.
    </p>
  </div>

  <div
    class="relative border-l-2 border-border ml-4 pl-6 space-y-6 flex-1 overflow-y-auto pr-2 max-h-[65vh]"
  >
    {#each logs as log (log.id)}
      {@const tipoNorm = normalizarTipo(log.tipo)}
      {@const estilos = tipoEstilos[tipoNorm]}
      {@const Icono = tipoIcono[tipoNorm]}

      <div class="relative animate-fade-in text-xs">
        <span
          class="absolute -left-[35px] top-0.5 w-6 h-6 rounded-lg flex items-center justify-center border shadow-xs {estilos.bg} {estilos.texto} {estilos.borde}"
        >
          <Icono size={12} strokeWidth={2} />
        </span>

        <div
          class="flex flex-col sm:flex-row sm:items-center justify-between gap-1"
        >
          <div class="flex items-center gap-2 flex-wrap">
            <span
              class="inline-flex items-center gap-1 font-semibold text-foreground bg-muted px-2 py-0.5 rounded-md text-[10px] uppercase tracking-wide border border-border"
            >
              <User size={10} />
              <span>{log.usuario}</span>
            </span>
            <span class="font-semibold text-foreground">{log.accion}</span>
          </div>
          <span
            class="text-[10px] font-semibold text-muted-foreground tracking-tighter tabular-nums"
          >
            {formatearFecha(log.fecha)}
          </span>
        </div>

        <p
          class="text-muted-foreground font-medium mt-1.5 px-2.5 py-1.5 bg-muted/40 rounded-lg"
        >
          {log.detalles}
        </p>
      </div>
    {:else}
      <div
        class="py-12 text-center text-muted-foreground flex flex-col items-center justify-center gap-2"
      >
        <History size={24} strokeWidth={1.5} class="opacity-30" />
        <span class="font-medium text-[11px]">
          No se registran operaciones recientes en este espacio de trabajo.
        </span>
      </div>
    {/each}
  </div>
</div>
