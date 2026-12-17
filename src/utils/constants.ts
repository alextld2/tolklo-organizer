// src/utils/constants.ts

export const LISTA_COMERCIALES = ["Marcos", "Alfonso", "Jesus", "Maria Jesús", "Miguel"];

export const LISTA_DISENADORES = ["Alex", "Iván", "Yolanda", "Nuria"];

export const PROVEEDORES_SUBCONTRATA_SUGERIDOS = [
  "Gráficas 314",
  "Roly",
  "Taller Externo",
];

export const CHIPS_OBSERVACIONES_TALLER = [
  "Troquel nuevo",
  "El troquel lo tenemos",
  "Ver visual en el interior",
  "Laminados varios",
  "Muestra / Prueba color",
];

/**
 * Estados puros del flujo de producción en imprenta (independientes de la prioridad).
 */
export const LISTA_ESTADOS = ["Por hacer", "Imprimiendo", "Manipulado", "Terminado"];

/**
 * Prioridades independientes del estado de máquina.
 */
export const LISTA_PRIORIDADES = ["Urgente", "Alta", "Normal", "Pausa"] as const;

export const TIPOS_ENTREGA = [
  { id: "taller", label: "Recogida en taller", corto: "Taller" },
  { id: "reparto", label: "Reparto propio", corto: "Reparto" },
  { id: "envio", label: "Envío mensajería", corto: "Mensajería" },
] as const;

export function obtenerLogisticaTarea(acabadosJson: string | null | undefined): {
  tipoEntrega: "taller" | "reparto" | "envio";
  direccionEntrega: string;
  albaranAnonimo: boolean;
  tipoCaja: "aero" | "anonima";
} {
  try {
    const parsed = acabadosJson ? JSON.parse(acabadosJson) : {};
    const log = parsed?._logistica || {};
    const rawTipo = String(log.tipoEntrega || "taller").toLowerCase();
    const tipoEntrega: "taller" | "reparto" | "envio" =
      rawTipo === "reparto" ? "reparto" : rawTipo === "envio" ? "envio" : "taller";
    return {
      tipoEntrega,
      direccionEntrega: String(log.direccionEntrega || ""),
      albaranAnonimo: Boolean(log.albaranAnonimo),
      tipoCaja: log.tipoCaja === "anonima" ? "anonima" : "aero",
    };
  } catch {
    return { tipoEntrega: "taller", direccionEntrega: "", albaranAnonimo: false, tipoCaja: "aero" };
  }
}

export const LISTA_AREAS = ["DIGITAL", "OFFSET", "PLOTTER", "MIMAKI", "OPX", "DTF", "DISEÑO", "SUBCONTRATA"];

/**
 * Estilos de badge para cada estado. Fuente única de verdad para toda la app.
 * Incluye compatibilidad visual para registros legacy con estado "Urgente".
 */
export const ESTADOS_ESTILOS: Record<string, string> = {
  "Terminado": "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20",
  "Imprimiendo": "bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20",
  "Manipulado": "bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20",
  "Urgente": "bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 animate-pulse",
  "Por hacer": "bg-muted text-muted-foreground border border-border",
};

/**
 * Estilos de badge para prioridad independiente.
 */
export const PRIORIDADES_ESTILOS: Record<string, string> = {
  "Urgente": "bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30",
  "Alta": "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30",
  "Normal": "bg-muted/70 text-muted-foreground border border-border",
  "Pausa": "bg-zinc-500/10 text-zinc-500 dark:text-zinc-400 border border-zinc-500/20",
};

export interface InfoVencimiento {
  tipo: "atrasado" | "hoy" | "manana" | "proximo" | "normal" | "ninguno";
  etiqueta: string;
  clase: string;
  diasRestantes: number | null;
}

/**
 * Calcula el semáforo de entrega respecto a la fecha actual (YYYY-MM-DD o DD/MM/YYYY).
 * Si el parte ya está "Terminado", no muestra alertas de urgencia.
 */
export function evaluarVencimiento(
  fechaSalida: string | null | undefined,
  estado?: string | null
): InfoVencimiento {
  if (!fechaSalida || estado === "Terminado") {
    return { tipo: "ninguno", etiqueta: "", clase: "", diasRestantes: null };
  }

  const str = String(fechaSalida).trim();
  let fechaObj: Date | null = null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split("-").map(Number);
    fechaObj = new Date(y, m - 1, d);
  } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split("/").map(Number);
    fechaObj = new Date(y, m - 1, d);
  } else {
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) {
      fechaObj = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    }
  }

  if (!fechaObj) {
    return { tipo: "ninguno", etiqueta: "", clase: "", diasRestantes: null };
  }

  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const diffDias = Math.round((fechaObj.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDias < 0) {
    const diasAtraso = Math.abs(diffDias);
    return {
      tipo: "atrasado",
      etiqueta: diasAtraso === 1 ? "Atrasado 1d" : `Atrasado ${diasAtraso}d`,
      clase: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30",
      diasRestantes: diffDias,
    };
  }
  if (diffDias === 0) {
    return {
      tipo: "hoy",
      etiqueta: "Hoy",
      clase: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30",
      diasRestantes: 0,
    };
  }
  if (diffDias === 1) {
    return {
      tipo: "manana",
      etiqueta: "Mañana",
      clase: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20",
      diasRestantes: 1,
    };
  }
  return { tipo: "normal", etiqueta: "", clase: "", diasRestantes: diffDias };
}
