<script lang="ts">
  import { onMount } from "svelte";
  import { slide, fade } from "svelte/transition";
  import {
    LISTA_COMERCIALES,
    LISTA_DISENADORES,
    PROVEEDORES_SUBCONTRATA_SUGERIDOS,
    CHIPS_OBSERVACIONES_TALLER,
  } from "../utils/constants";
  import {
    CheckCircle2,
    AlertCircle,
    Check,
    Calendar,
    User,
    Hash,
    FileText,
    Warehouse,
    Store,
    Truck,
    MapPin,
    Layers,
    Printer,
    Settings2,
    Scissors,
    Package,
    Plus,
    Trash2,
    X,
    ArrowLeft,
    ArrowRight,
    Loader2,
    BookOpen,
    Sparkles,
    SlidersHorizontal,
    Palette,
    Info,
    Building2,
    Tag,
    Handshake,
    ChevronDown,
  } from "lucide-svelte";
  import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "./ui/card";
  import { Button } from "./ui/button";
  import { Input } from "./ui/input";
  import { Badge } from "./ui/badge";
  import {
    Select,
    SelectTrigger,
    SelectValue,
    SelectContent,
    SelectItem,
  } from "./ui/select";

  export let workspace: string = "";
  export let clientesExistentes: string[] = [];
  export let proximoNumParte: string = "";

  // --- GESTIÓN DE BORRADOR LOCAL Y MODO OFFLINE ---
  $: claveBorrador = `tolklo_draft_tarea_${workspace || 'produccion'}`;
  let borradorExistente: any = null;
  let timerAutoGuardado: any = null;

  onMount(() => {
    try {
      const guardado = localStorage.getItem(`tolklo_draft_tarea_${workspace || 'produccion'}`);
      if (guardado) {
        const parsed = JSON.parse(guardado);
        if (parsed && (parsed.cliente || parsed.descripcionGeneral || (parsed.desgloses && parsed.desgloses[0]?.descripcionProducto))) {
          borradorExistente = parsed;
        }
      }
    } catch (e) {
      console.error("Error al cargar borrador local:", e);
    }
  });

  // --- ESTADO INTERNO DEL WIZARD Y NOTIFICACIONES ---
  let pasoActual = 1;
  let mensajeNotificacion = "";
  let tipoNotificacion: "success" | "error" = "success";
  let guardandoDato = false;

  // --- PASO 1: ADM & LOGÍSTICA ---
  $: numParte = proximoNumParte;
  let cliente = "";
  let comercial = "Marcos";
  let diseñador = "Sin asignar";
  let prioridad = "Normal";
  let fechaSalida = "";
  let tipoEntrega = "taller";
  let direccionEntrega = "";
  let albaranAnonimo = false;
  let tipoCaja: "aero" | "anonima" = "aero";

  $: diasPlazoTexto = (() => {
    if (!fechaSalida) return "";
    const hoy = new Date();
    const hoySolo = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const [y, m, d] = fechaSalida.split("-").map(Number);
    if (!y || !m || !d) return "";
    const salida = new Date(y, m - 1, d);
    const diff = Math.round((salida.getTime() - hoySolo.getTime()) / (1000 * 60 * 60 * 24));
    if (diff < 0) return `Atrasado ${Math.abs(diff)}d`;
    if (diff === 0) return "Hoy";
    if (diff === 1) return "Mañana (1 día)";
    return `${diff} días`;
  })();

  // --- DIRECCIONES REGISTRADAS DEL CLIENTE ---
  let direccionesCliente: Array<{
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
  let ultimoClienteBuscado = "";

  $: if (cliente && cliente.trim().length > 1) {
    buscarDireccionesCliente(cliente.trim());
  } else {
    direccionesCliente = [];
    ultimoClienteBuscado = "";
  }

  async function buscarDireccionesCliente(nombre: string) {
    if (nombre === ultimoClienteBuscado) return;
    ultimoClienteBuscado = nombre;
    cargandoDirecciones = true;
    try {
      const resp = await fetch(
        `/api/direcciones/list?cliente=${encodeURIComponent(nombre)}`,
      );
      if (resp.ok) {
        direccionesCliente = await resp.json();
      } else {
        direccionesCliente = [];
      }
    } catch (err) {
      console.error(err);
      direccionesCliente = [];
    } finally {
      cargandoDirecciones = false;
    }
  }

  // Buscador predictivo de clientes
  let mostrarSugerencias = false;
  $: sugerenciasFiltradas =
    cliente.trim() !== ""
      ? clientesExistentes.filter(
          (c) =>
            c.toLowerCase().includes(cliente.toLowerCase()) &&
            c.toLowerCase() !== cliente.toLowerCase(),
        )
      : [];

  function seleccionarCliente(nombre: string) {
    cliente = nombre;
    mostrarSugerencias = false;
  }

  const comerciales = LISTA_COMERCIALES;

  // --- PASO 2: PRODUCCIÓN & DESGLOSE ---
  let areasSeleccionadas: string[] = ["DIGITAL"];
  $: area = areasSeleccionadas.length > 0 ? areasSeleccionadas.join(" / ") : "DIGITAL";
  $: tieneSubcontrata = areasSeleccionadas.includes("SUBCONTRATA");

  let empresaSubcontrata = "";

  function toggleArea(item: string) {
    if (areasSeleccionadas.includes(item)) {
      if (areasSeleccionadas.length > 1) {
        areasSeleccionadas = areasSeleccionadas.filter((a) => a !== item);
      }
    } else {
      areasSeleccionadas = [...areasSeleccionadas, item];
    }
  }

  let descripcionGeneral = "";
  let pedidoCliente = "";
  let tamanoA = "";
  let tamanoC = "";
  let tamanoF = "";
  let numPaginas = "";
  let observacionesTaller = "";

  let desgloses: Array<{
    descripcionProducto: string;
    cantidad: number | null;
    medida?: string;
    tintas?: string;
    subcontratado?: boolean;
  }> = [{ descripcionProducto: "", cantidad: null, medida: "", tintas: "", subcontratado: false }];

  $: totalUnidadesDesglose = desgloses.reduce(
    (acc, item) => acc + (Number(item.cantidad) || 0),
    0
  );

  function agregarFilaDesglose() {
    desgloses = [
      ...desgloses,
      { descripcionProducto: "", cantidad: null, medida: "", tintas: "", subcontratado: false },
    ];
  }
  function eliminarFilaDesglose(index: number) {
    if (desgloses.length > 1)
      desgloses = desgloses.filter((_, i) => i !== index);
  }
  function handleDesgloseKeydown(e: KeyboardEvent, idx: number) {
    if (e.key === "Enter" && idx === desgloses.length - 1) {
      e.preventDefault();
      agregarFilaDesglose();
    }
  }

  function toggleChipObservacion(chip: string) {
    const actual = observacionesTaller.trim();
    const regex = new RegExp(`(^|\\n|\\s·\\s)${chip.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|\\n|\\s·\\s)`, "i");
    if (regex.test(actual)) {
      observacionesTaller = actual
        .split(/\s*·\s*|\n/)
        .map((s) => s.trim())
        .filter((s) => s && s.toLowerCase() !== chip.toLowerCase())
        .join(" · ");
    } else {
      observacionesTaller = actual ? `${actual} · ${chip}` : chip;
    }
  }

  const plantillasRapidas = [
    {
      id: "tarjetas",
      label: "Tarjetas 85×55",
      aplicar: () => {
        areasSeleccionadas = ["DIGITAL"];
        if (!descripcionGeneral) descripcionGeneral = "TARJETA DE VISITA";
        tamanoF = "85x55";
        papelInterior = "MATE DE 350 GRS";
        colorInterior = "4+4";
        laminadoTipo = "2 caras";
        tipoLaminadoCara1 = { ...tipoLaminadoCara1, mate: true };
      },
    },
    {
      id: "caja",
      label: "Caja Folding",
      aplicar: () => {
        areasSeleccionadas = ["DIGITAL"];
        if (!descripcionGeneral) descripcionGeneral = "CAJA FOLDING";
        papelInterior = "FOLDING DE 295 GRS";
        colorInterior = "4+0";
        acabados = { ...acabados, troquelado: true, pegado: true };
        laminadoTipo = "1 cara";
      },
    },
    {
      id: "etiquetas",
      label: "Etiquetas Rollo (TS)",
      aplicar: () => {
        areasSeleccionadas = ["SUBCONTRATA"];
        empresaSubcontrata = "Gráficas 314";
        if (!descripcionGeneral) descripcionGeneral = "ETIQUETAS EN ROLLO";
        papelInterior = "EN ROLLO EN MATE";
        colorInterior = "4+0";
      },
    },
    {
      id: "minutas",
      label: "Minutas / Evento",
      aplicar: () => {
        areasSeleccionadas = ["DIGITAL"];
        if (!descripcionGeneral) descripcionGeneral = "MINUTA / PAPELERÍA EVENTO";
        papelInterior = "MATE DE 300 GRS";
        colorInterior = "VER PARTE SUPERIOR";
        if (desgloses.length === 1 && !desgloses[0].descripcionProducto) {
          desgloses = [
            { descripcionProducto: "BANQUETE", cantidad: null, medida: "120x220", tintas: "4+0", subcontratado: false },
            { descripcionProducto: "MESEROS", cantidad: null, medida: "150x150", tintas: "4+4", subcontratado: false },
          ];
        }
      },
    },
    {
      id: "dtf",
      label: "DTF Textil",
      aplicar: () => {
        areasSeleccionadas = ["DTF"];
        if (!descripcionGeneral) descripcionGeneral = "DTF Y ESTAMPACIÓN TEXTIL";
        papelInterior = "PROVEEDOR ROLY";
        colorInterior = "VER INTERIOR";
        if (!observacionesTaller.toLowerCase().includes("ver visual")) {
          observacionesTaller = observacionesTaller
            ? `${observacionesTaller} · Ver visual en el interior`
            : "Ver visual en el interior";
        }
      },
    },
  ];

  // --- PASO 3: FICHA TÉCNICA (HOMOGÉNEA Y SIN DUPLICIDADES) ---
  let tienePortadaDistinta = false;
  let mostrarEncuadernacion = false;

  let papelPortada = "";
  let colorPortada = "";
  let papelInterior = "";
  let colorInterior = "";

  let tipoTintaPortada = "estandar";
  let listaPantonesPortada: string[] = [];
  let inputPantonePortada = "";

  let tipoTintaInterior = "estandar";
  let listaPantonesInterior: string[] = [];
  let inputPantoneInterior = "";

  $: tintasEnLineas = desgloses
    .map((d) => (d.tintas || "").trim())
    .filter(Boolean);
  $: tieneTintasPorLinea = tintasEnLineas.length > 0;

  // Abrir automáticamente encuadernación si el usuario introdujo Nº Páginas en Paso 2
  $: if (numPaginas && numPaginas.trim() !== "") {
    mostrarEncuadernacion = true;
  }

  $: requiereConfigurarTintasPortada = ["1+0", "1+1", "2+2", "4+1", "Pantone"].includes(
    colorPortada,
  );
  $: requiereConfigurarTintasInterior = ["1+0", "1+1", "2+2", "4+1", "Pantone"].includes(
    colorInterior,
  );

  function añadirPantonePortada() {
    if (inputPantonePortada.trim() !== "") {
      listaPantonesPortada = [
        ...listaPantonesPortada,
        inputPantonePortada.trim().toUpperCase(),
      ];
      inputPantonePortada = "";
    }
  }
  function eliminarPantonePortada(idx: number) {
    listaPantonesPortada = listaPantonesPortada.filter((_, i) => i !== idx);
  }

  function añadirPantoneInterior() {
    if (inputPantoneInterior.trim() !== "") {
      listaPantonesInterior = [
        ...listaPantonesInterior,
        inputPantoneInterior.trim().toUpperCase(),
      ];
      inputPantoneInterior = "";
    }
  }
  function eliminarPantoneInterior(idx: number) {
    listaPantonesInterior = listaPantonesInterior.filter((_, i) => i !== idx);
  }

  let encuadernacion: Record<string, boolean> = {
    rustica: false,
    cosida: false,
    contracolado: false,
    fresada: false,
    colapur: false,
    solapa: false,
    faja: false,
  };
  const etiquetasEncuadernacion: Record<string, string> = {
    rustica: "Rústica",
    cosida: "Cosida",
    contracolado: "Contracolado",
    fresada: "Fresada",
    colapur: "Cola PUR",
    solapa: "Solapa",
    faja: "Faja",
  };
  let espiralColor = "";
  let wireOColor = "";
  let grapadoTipo = "No";
  let talonariosTipo = "No";

  let acabados: Record<string, boolean> = {
    hendido: false,
    plegado: false,
    troquelado: false,
    perforado: false,
    goma: false,
    pegado: false,
    agujero: false,
    enumerado: false,
  };
  const etiquetasAcabados: Record<string, string> = {
    hendido: "Hendido",
    plegado: "Plegado",
    troquelado: "Troquelado",
    perforado: "Perforado",
    goma: "Goma",
    pegado: "Pegado",
    agujero: "Agujero",
    enumerado: "Numerado",
  };

  let barnizUVTipo = "No";
  let barnizSobreimpresion = "No";
  let estampingTipo = "No";

  let laminadoTipo = "Sin laminado";
  let laminadoEspecial = "";
  let tipoLaminadoCara1: Record<string, boolean> = {
    brillo: false,
    mate: false,
    softTouch: false,
    sandy: false,
    antiAranazos: false,
  };
  let tipoLaminadoCara2: Record<string, boolean> = {
    brillo: false,
    mate: false,
    softTouch: false,
    sandy: false,
    antiAranazos: false,
  };

  $: encuadernacionActivaCount =
    Object.values(encuadernacion).filter(Boolean).length +
    (espiralColor.trim() ? 1 : 0) +
    (wireOColor.trim() ? 1 : 0) +
    (grapadoTipo !== "No" && grapadoTipo !== "Seleccionar opción" ? 1 : 0) +
    (talonariosTipo !== "No" ? 1 : 0);

  // Selección única y mutuamente excluyente de acabado de laminado
  function seleccionarLaminadoCara1(key: string) {
    const yaSeleccionado = tipoLaminadoCara1[key];
    const nuevoEstado: Record<string, boolean> = {
      brillo: false,
      sandy: false,
      softTouch: false,
      antiAranazos: false,
      mate: false,
    };
    nuevoEstado[key] = !yaSeleccionado;
    tipoLaminadoCara1 = nuevoEstado;
    if (laminadoTipo === "2 caras") {
      tipoLaminadoCara2 = { ...nuevoEstado };
    }
  }

  function seleccionarLaminadoCara2(key: string) {
    const yaSeleccionado = tipoLaminadoCara2[key];
    const nuevoEstado: Record<string, boolean> = {
      brillo: false,
      sandy: false,
      softTouch: false,
      antiAranazos: false,
      mate: false,
    };
    nuevoEstado[key] = !yaSeleccionado;
    tipoLaminadoCara2 = nuevoEstado;
  }

  // Sincronización automática si se selecciona "2 caras"
  $: if (laminadoTipo === "2 caras") {
    tipoLaminadoCara2 = { ...tipoLaminadoCara1 };
  }

  const areasImpresion = [
    "DIGITAL",
    "PLOTTER",
    "MIMAKI",
    "DISEÑO",
    "OFFSET",
    "OPX",
    "DTF",
    "SUBCONTRATA",
  ];
  const opcionesColor = ["4+0", "4+4", "1+0", "1+1", "2+2", "4+1", "Pantone"];
  const soportesRapidos = [
    "MATE DE 300 GRS",
    "MATE DE 350 GRS",
    "FOLDING DE 295 GRS",
    "OFFSET 90 GRS",
    "ESTUCADO 135 GRS",
    "EN ROLLO EN MATE",
    "EN ROLLO EN BRILLO",
    "VINILO ADHESIVO",
    "PROVEEDOR ROLY",
  ];

  function irAlSiguiente() {
    if (pasoActual === 1) {
      if (!cliente.trim() || !fechaSalida) {
        mensajeNotificacion = "Por favor, completa el Cliente y la Fecha de Salida antes de continuar.";
        tipoNotificacion = "error";
        return;
      }
    }
    if (pasoActual < 3) {
      mensajeNotificacion = "";
      pasoActual += 1;
    }
  }

  function irAlAnterior() {
    if (pasoActual > 1) {
      mensajeNotificacion = "";
      pasoActual -= 1;
    }
  }

  function restaurarBorrador() {
    if (!borradorExistente) return;
    cliente = borradorExistente.cliente || "";
    comercial = borradorExistente.comercial || "Marcos";
    diseñador = borradorExistente.diseñador || "Sin asignar";
    prioridad = borradorExistente.prioridad || "Normal";
    fechaSalida = borradorExistente.fechaSalida || "";
    tipoEntrega = borradorExistente.tipoEntrega || "taller";
    direccionEntrega = borradorExistente.direccionEntrega || "";
    albaranAnonimo = !!borradorExistente.albaranAnonimo;
    tipoCaja = borradorExistente.tipoCaja || "aero";
    area = borradorExistente.area || "DIGITAL";
    areasSeleccionadas = borradorExistente.areasSeleccionadas || [area];
    empresaSubcontrata = borradorExistente.empresaSubcontrata || "";
    descripcionGeneral = borradorExistente.descripcionGeneral || "";
    pedidoCliente = borradorExistente.pedidoCliente || "";
    tamanoA = borradorExistente.tamanoA || "";
    tamanoC = borradorExistente.tamanoC || "";
    tamanoF = borradorExistente.tamanoF || "";
    numPaginas = borradorExistente.numPaginas || "";
    observacionesTaller = borradorExistente.observacionesTaller || "";
    if (Array.isArray(borradorExistente.desgloses) && borradorExistente.desgloses.length > 0) {
      desgloses = borradorExistente.desgloses;
    }
    papelPortada = borradorExistente.papelPortada || "";
    colorPortada = borradorExistente.colorPortada || "";
    tienePortadaDistinta = Boolean(borradorExistente.tienePortadaDistinta || papelPortada || colorPortada);
    papelInterior = borradorExistente.papelInterior || "";
    colorInterior = borradorExistente.colorInterior || "";
    tipoTintaPortada = borradorExistente.tipoTintaPortada || "estandar";
    listaPantonesPortada = borradorExistente.listaPantonesPortada || [];
    tipoTintaInterior = borradorExistente.tipoTintaInterior || "estandar";
    listaPantonesInterior = borradorExistente.listaPantonesInterior || [];
    if (borradorExistente.encuadernacion) encuadernacion = { ...encuadernacion, ...borradorExistente.encuadernacion };
    espiralColor = borradorExistente.espiralColor || "";
    wireOColor = borradorExistente.wireOColor || "";
    if (borradorExistente.acabados) acabados = { ...acabados, ...borradorExistente.acabados };
    grapadoTipo = borradorExistente.grapadoTipo || "No";
    talonariosTipo = borradorExistente.talonariosTipo || "No";
    barnizUVTipo = borradorExistente.barnizUVTipo || "No";
    barnizSobreimpresion = borradorExistente.barnizSobreimpresion || "No";
    estampingTipo = borradorExistente.estampingTipo || "No";
    laminadoTipo = borradorExistente.laminadoTipo || "Sin laminado";
    laminadoEspecial = borradorExistente.laminadoEspecial || "";
    if (borradorExistente.tipoLaminadoCara1) tipoLaminadoCara1 = borradorExistente.tipoLaminadoCara1;
    if (borradorExistente.tipoLaminadoCara2) tipoLaminadoCara2 = borradorExistente.tipoLaminadoCara2;
    if (borradorExistente.pasoActual && borradorExistente.pasoActual > 1) {
      pasoActual = borradorExistente.pasoActual;
    }
    mensajeNotificacion = "¡Borrador recuperado con éxito! Puedes continuar donde lo dejaste.";
    tipoNotificacion = "success";
    borradorExistente = null;
  }

  function descartarBorrador() {
    try {
      localStorage.removeItem(claveBorrador);
    } catch {}
    borradorExistente = null;
  }

  function autoguardarBorrador() {
    if (!cliente && !descripcionGeneral && (!desgloses || desgloses.every(d => !d.descripcionProducto))) {
      return;
    }
    if (timerAutoGuardado) clearTimeout(timerAutoGuardado);
    timerAutoGuardado = setTimeout(() => {
      try {
        const datos = {
          timestamp: Date.now(),
          fechaHora: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          pasoActual,
          cliente,
          comercial,
          diseñador: diseñador && diseñador !== "Sin asignar" && diseñador !== "__none__" ? diseñador : null,
          prioridad,
          fechaSalida,
          tipoEntrega,
          direccionEntrega,
          albaranAnonimo,
          tipoCaja,
          area,
          areasSeleccionadas,
          tieneSubcontrata,
          empresaSubcontrata,
          descripcionGeneral,
          pedidoCliente,
          tamanoA,
          tamanoC,
          tamanoF,
          numPaginas,
          observacionesTaller,
          desgloses,
          tienePortadaDistinta,
          papelPortada,
          colorPortada,
          papelInterior,
          colorInterior,
          tipoTintaPortada,
          listaPantonesPortada,
          tipoTintaInterior,
          listaPantonesInterior,
          encuadernacion,
          espiralColor,
          wireOColor,
          acabados,
          grapadoTipo,
          talonariosTipo,
          barnizUVTipo,
          barnizSobreimpresion,
          estampingTipo,
          laminadoTipo,
          laminadoEspecial,
          tipoLaminadoCara1,
          tipoLaminadoCara2
        };
        localStorage.setItem(claveBorrador, JSON.stringify(datos));
      } catch (err) {
        console.error("Error al persistir borrador:", err);
      }
    }, 400);
  }

  $: if (cliente || descripcionGeneral || fechaSalida || desgloses || papelPortada || colorPortada || pasoActual) {
    autoguardarBorrador();
  }

  // PROCESAR ENVÍO CON INCREMENTO REACTIVO AUTOMÁTICO (RUTA EXACTA /api/tarea/create)
  async function procesarEnvio() {
    if (!cliente.trim() || !fechaSalida) {
      mensajeNotificacion =
        "Faltan campos obligatorios por rellenar (Cliente o Fecha Salida).";
      tipoNotificacion = "error";
      pasoActual = 1;
      return;
    }

    guardandoDato = true;
    mensajeNotificacion = "";

    try {
      // Preparar desgloses: si es 1 sola línea sin concepto pero con cantidad, usar la descripción general
      const desglosesPreparados = desgloses
        .map((d) => {
          const concepto = (d.descripcionProducto || "").trim();
          const cant = d.cantidad !== null && d.cantidad !== undefined ? Number(d.cantidad) : 0;
          if (!concepto && cant > 0 && desgloses.length === 1 && descripcionGeneral.trim()) {
            return { ...d, descripcionProducto: descripcionGeneral.trim(), cantidad: cant };
          }
          return { ...d, descripcionProducto: concepto, cantidad: cant };
        })
        .filter((d) => d.descripcionProducto !== "" || d.cantidad > 0);

      // 1. Enviamos el objeto completo incluyendo la Ficha Técnica del Paso 3
      const response = await fetch(`/api/tarea/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          numParte,
          workspaceId: workspace,
          cliente,
          descripcionGeneral,
          pedidoCliente,
          tamanoA,
          tamanoC,
          tamanoF,
          numPaginas,
          observacionesTaller,
          comercial,
          diseñador: diseñador && diseñador !== "Sin asignar" && diseñador !== "__none__" ? diseñador : null,
          prioridad,
          fechaSalida,
          tipoEntrega,
          direccionEntrega,
          albaranAnonimo,
          tipoCaja,
          area,
          subcontrata: tieneSubcontrata && empresaSubcontrata.trim() ? empresaSubcontrata.trim() : null,
          desgloses: desglosesPreparados,
          papelPortada: tienePortadaDistinta ? papelPortada : "",
          colorPortada: tienePortadaDistinta ? colorPortada : "",
          tipoTintaPortada: tienePortadaDistinta ? tipoTintaPortada : "estandar",
          listaPantonesPortada: tienePortadaDistinta ? listaPantonesPortada : [],
          papelInterior,
          colorInterior: colorInterior || (tieneTintasPorLinea ? "VER PARTE SUPERIOR" : ""),
          tipoTintaInterior,
          listaPantonesInterior,
          espiralColor,
          wireOColor,
          grapadoTipo: grapadoTipo === "No" ? "" : grapadoTipo,
          talonariosTipo: talonariosTipo === "No" ? "" : talonariosTipo,
          barnizUVTipo,
          barnizSobreimpresion,
          estampingTipo,
          laminadoTipo,
          laminadoEspecial,
          encuadernacion,
          acabados,
          tipoLaminadoCara1: laminadoTipo === "Sin laminado" ? {} : tipoLaminadoCara1,
          tipoLaminadoCara2: laminadoTipo === "Sin laminado" || laminadoTipo === "1 cara" ? {} : tipoLaminadoCara2,
        }),
      });

      if (!response.ok) {
        const datosError = await response.json().catch(() => ({}));
        throw new Error(
          datosError.error || "Error indeterminado en el servidor.",
        );
      }

      const resData = await response.json().catch(() => ({}));
      const numParteAsignado = resData.numParte || numParte;
      const fueReasignado = !!resData.reasignado;

      // 2. 🔥 EL NUEVO FLUJO MÁSTER: Abrimos la ruta del PDF real dinámico con el número definitivo
      window.open(`/w/${workspace}/parte/${numParteAsignado}/print`, "_blank");

      // 3. Limpiamos el borrador local ya guardado en servidor
      try {
        localStorage.removeItem(claveBorrador);
        borradorExistente = null;
      } catch {}

      if (fueReasignado) {
        mensajeNotificacion = `¡Parte guardado con éxito! Se ha asignado el #${numParteAsignado} (el #${numParte} fue ocupado simultáneamente por otro usuario).`;
      } else {
        mensajeNotificacion = `¡Parte #${numParteAsignado} guardado con éxito en Turso!`;
      }
      tipoNotificacion = "success";

      // 4. Incrementamos el contador reactivo en caliente
      const fragmentos = numParteAsignado.split("-");
      if (fragmentos[1]) {
        const numeroActual = parseInt(fragmentos[1], 10);
        const proximoNumero = numeroActual + 1;
        proximoNumParte = `${fragmentos[0]}-${proximoNumero.toString().padStart(4, "0")}`;
      }

      // 5. Reseteamos el formulario a virgen
      cliente = "";
      diseñador = "Sin asignar";
      prioridad = "Normal";
      descripcionGeneral = "";
      pedidoCliente = "";
      tamanoA = "";
      tamanoC = "";
      tamanoF = "";
      numPaginas = "";
      observacionesTaller = "";
      fechaSalida = "";
      direccionEntrega = "";
      albaranAnonimo = false;
      tipoCaja = "aero";
      tipoEntrega = "taller";
      area = "DIGITAL";
      areasSeleccionadas = ["DIGITAL"];
      empresaSubcontrata = "";
      desgloses = [{ descripcionProducto: "", cantidad: null, medida: "", tintas: "", subcontratado: false }];
      tienePortadaDistinta = false;
      mostrarEncuadernacion = false;
      papelPortada = "";
      colorPortada = "";
      papelInterior = "";
      colorInterior = "";
      listaPantonesPortada = [];
      listaPantonesInterior = [];
      espiralColor = "";
      wireOColor = "";
      grapadoTipo = "No";
      talonariosTipo = "No";
      barnizUVTipo = "No";
      barnizSobreimpresion = "No";
      estampingTipo = "No";
      laminadoTipo = "Sin laminado";
      laminadoEspecial = "";
      encuadernacion = {
        rustica: false,
        cosida: false,
        contracolado: false,
        fresada: false,
        colapur: false,
        solapa: false,
        faja: false,
      };
      acabados = {
        hendido: false,
        troquelado: false,
        goma: false,
        plegado: false,
        perforado: false,
        pegado: false,
        agujero: false,
        enumerado: false,
      };
      espiralColor = "";
      wireOColor = "";
      grapadoTipo = "Seleccionar opción";
      barnizUVTipo = "No";
      estampingTipo = "No requiere";
      laminadoTipo = "1 cara";

      pasoActual = 1;
    } catch (err: any) {
      // Guardado inmediato de seguridad en localStorage para evitar cualquier pérdida de datos
      try {
        const datos = {
          timestamp: Date.now(),
          fechaHora: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          pasoActual,
          cliente,
          comercial,
          diseñador: diseñador && diseñador !== "Sin asignar" && diseñador !== "__none__" ? diseñador : null,
          prioridad,
          fechaSalida,
          tipoEntrega,
          direccionEntrega,
          albaranAnonimo,
          tipoCaja,
          area,
          areasSeleccionadas,
          tieneSubcontrata,
          empresaSubcontrata,
          descripcionGeneral,
          pedidoCliente,
          tamanoA,
          tamanoC,
          tamanoF,
          numPaginas,
          observacionesTaller,
          desgloses,
          tienePortadaDistinta,
          papelPortada,
          colorPortada,
          papelInterior,
          colorInterior,
          tipoTintaPortada,
          listaPantonesPortada,
          tipoTintaInterior,
          listaPantonesInterior,
          encuadernacion,
          espiralColor,
          wireOColor,
          acabados,
          grapadoTipo,
          talonariosTipo,
          barnizUVTipo,
          barnizSobreimpresion,
          estampingTipo,
          laminadoTipo,
          laminadoEspecial,
          tipoLaminadoCara1,
          tipoLaminadoCara2
        };
        localStorage.setItem(claveBorrador, JSON.stringify(datos));
      } catch {}

      const esErrorDeRed = typeof navigator !== "undefined" && (!navigator.onLine || err.name === "TypeError" || String(err.message).includes("fetch"));
      if (esErrorDeRed) {
        mensajeNotificacion = "⚠️ Error de red o sin conexión: Tu parte de trabajo se ha guardado íntegro en este navegador. No has perdido ningún dato. En cuanto vuelva la conexión, pulsa de nuevo en 'Guardar Parte'.";
      } else {
        mensajeNotificacion = `${err.message}`;
      }
      tipoNotificacion = "error";
    } finally {
      guardandoDato = false;
      setTimeout(() => {
        mensajeNotificacion = "";
      }, 6000);
    }
  }
</script>

<!-- CONTENEDOR PRINCIPAL DEL WIZARD -->
<div class="w-full max-w-5xl mx-auto flex flex-col space-y-6 text-foreground font-sans pb-10">

  <!-- AVISO DE BORRADOR LOCAL PENDIENTE -->
  {#if borradorExistente}
    <div 
      transition:slide={{ duration: 200 }}
      class="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-950 dark:text-amber-200 shadow-sm"
    >
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center flex-shrink-0 text-amber-600 dark:text-amber-400">
          <Sparkles class="w-5 h-5" />
        </div>
        <div>
          <p class="font-bold text-sm text-foreground">Borrador pendiente encontrado</p>
          <p class="text-xs text-muted-foreground">
            Guardado localmente a las {borradorExistente.fechaHora || 'recientemente'}{borradorExistente.cliente ? ` para ${borradorExistente.cliente}` : ''}.
          </p>
        </div>
      </div>
      <div class="flex items-center gap-2 self-end sm:self-auto">
        <Button size="sm" variant="outline" class="text-xs h-8" onclick={descartarBorrador}>
          Descartar
        </Button>
        <Button size="sm" class="text-xs h-8 bg-amber-600 hover:bg-amber-700 text-white" onclick={restaurarBorrador}>
          Recuperar borrador
        </Button>
      </div>
    </div>
  {/if}

  <!-- 🧭 STEPPER INDICATOR (ESTILO SHADCN / ZINC) -->
  <div class="bg-card border border-border/80 rounded-2xl p-4 sm:p-5 shadow-2xs">
    <div class="flex items-center justify-between max-w-3xl mx-auto relative">
      
      <!-- Paso 1 -->
      <button
        type="button"
        onclick={() => (pasoActual = 1)}
        class="flex items-center gap-3 group text-left cursor-pointer transition-all bg-transparent border-none p-0"
      >
        <div
          class="w-10 h-10 rounded-xl flex items-center justify-center font-semibold text-xs transition-all duration-200 shadow-2xs {pasoActual === 1
            ? 'bg-primary text-primary-foreground ring-4 ring-primary/10'
            : pasoActual > 1
              ? 'bg-primary/15 text-primary border border-primary/30'
              : 'bg-muted text-muted-foreground border border-border'}"
        >
          {#if pasoActual > 1}
            <Check class="w-4 h-4" />
          {:else}
            <FileText class="w-4 h-4" />
          {/if}
        </div>
        <div class="hidden sm:flex flex-col">
          <span class="text-[10px] uppercase font-semibold tracking-wider {pasoActual === 1 ? 'text-primary font-bold' : 'text-muted-foreground'}">Paso 1</span>
          <span class="text-xs font-semibold {pasoActual === 1 ? 'text-foreground' : 'text-muted-foreground'}">Administrativo</span>
        </div>
      </button>

      <!-- Línea conectora 1 -> 2 -->
      <div class="flex-1 h-0.5 mx-3 sm:mx-6 rounded-full transition-all duration-300 {pasoActual > 1 ? 'bg-primary/40' : 'bg-border'}"></div>

      <!-- Paso 2 -->
      <button
        type="button"
        onclick={() => { if (cliente.trim() && fechaSalida) pasoActual = 2; }}
        class="flex items-center gap-3 group text-left cursor-pointer transition-all bg-transparent border-none p-0"
      >
        <div
          class="w-10 h-10 rounded-xl flex items-center justify-center font-semibold text-xs transition-all duration-200 shadow-2xs {pasoActual === 2
            ? 'bg-primary text-primary-foreground ring-4 ring-primary/10'
            : pasoActual > 2
              ? 'bg-primary/15 text-primary border border-primary/30'
              : 'bg-muted text-muted-foreground border border-border'}"
        >
          {#if pasoActual > 2}
            <Check class="w-4 h-4" />
          {:else}
            <Layers class="w-4 h-4" />
          {/if}
        </div>
        <div class="hidden sm:flex flex-col">
          <span class="text-[10px] uppercase font-semibold tracking-wider {pasoActual === 2 ? 'text-primary font-bold' : 'text-muted-foreground'}">Paso 2</span>
          <span class="text-xs font-semibold {pasoActual === 2 ? 'text-foreground' : 'text-muted-foreground'}">Producción</span>
        </div>
      </button>

      <!-- Línea conectora 2 -> 3 -->
      <div class="flex-1 h-0.5 mx-3 sm:mx-6 rounded-full transition-all duration-300 {pasoActual > 2 ? 'bg-primary/40' : 'bg-border'}"></div>

      <!-- Paso 3 -->
      <button
        type="button"
        onclick={() => { if (cliente.trim() && fechaSalida) pasoActual = 3; }}
        class="flex items-center gap-3 group text-left cursor-pointer transition-all bg-transparent border-none p-0"
      >
        <div
          class="w-10 h-10 rounded-xl flex items-center justify-center font-semibold text-xs transition-all duration-200 shadow-2xs {pasoActual === 3
            ? 'bg-primary text-primary-foreground ring-4 ring-primary/10'
            : 'bg-muted text-muted-foreground border border-border'}"
        >
          <Settings2 class="w-4 h-4" />
        </div>
        <div class="hidden sm:flex flex-col">
          <span class="text-[10px] uppercase font-semibold tracking-wider {pasoActual === 3 ? 'text-primary font-bold' : 'text-muted-foreground'}">Paso 3</span>
          <span class="text-xs font-semibold {pasoActual === 3 ? 'text-foreground' : 'text-muted-foreground'}">Ficha Técnica</span>
        </div>
      </button>

    </div>
  </div>

  <!-- 🔔 NOTIFICACIÓN FLOTANTE / INLINE -->
  {#if mensajeNotificacion}
    <div
      transition:slide={{ duration: 200 }}
      class="w-full p-3.5 rounded-xl text-xs font-medium tracking-tight shadow-2xs flex items-center gap-2.5 {tipoNotificacion === 'success'
        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
        : 'bg-destructive/10 text-destructive border border-destructive/20'}"
    >
      {#if tipoNotificacion === "success"}
        <CheckCircle2 class="w-4 h-4 flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
      {:else}
        <AlertCircle class="w-4 h-4 flex-shrink-0 text-destructive" />
      {/if}
      <span class="flex-1">{mensajeNotificacion}</span>
      <button
        type="button"
        onclick={() => (mensajeNotificacion = "")}
        class="text-muted-foreground hover:text-foreground p-1 transition-colors rounded-md"
      >
        <X class="w-3.5 h-3.5" />
      </button>
    </div>
  {/if}

  <!-- ========================================================================= -->
  <!-- PASO 1: ADM & LOGÍSTICA -->
  <!-- ========================================================================= -->
  {#if pasoActual === 1}
    <div class="space-y-6" in:fade={{ duration: 150 }}>
      
      <!-- Datos Principales -->
      <Card class="border-border/80 shadow-2xs">
        <CardHeader class="pb-4">
          <div class="flex items-center gap-2">
            <div class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <FileText class="w-4 h-4" />
            </div>
            <div>
              <CardTitle class="text-base font-semibold">Identificación y Plazos</CardTitle>
              <CardDescription class="text-xs text-muted-foreground">
                Apertura técnica, asignación de comercial y fecha comprometida de entrega.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent class="space-y-5">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            
            <!-- Número de Parte -->
            <div class="flex flex-col space-y-1.5">
              <label for="numParte" class="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Hash class="w-3.5 h-3.5" /> Número de Parte (Automático)
              </label>
              <div class="relative">
                <input
                  id="numParte"
                  type="text"
                  bind:value={numParte}
                  readonly
                  class="flex h-9 w-full rounded-xl border border-input bg-muted/60 px-3 py-1 font-mono text-xs font-semibold text-muted-foreground cursor-not-allowed select-none shadow-2xs"
                />
                <Badge variant="secondary" class="absolute right-2 top-1.5 text-[9px] font-mono pointer-events-none">
                  AUTO
                </Badge>
              </div>
            </div>

            <!-- Comercial Asignado con Shadcn Select -->
            <div class="flex flex-col space-y-1.5">
              <label class="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <User class="w-3.5 h-3.5" /> Comercial Asignado
              </label>
              <Select bind:value={comercial}>
                <SelectTrigger class="h-9 rounded-xl">
                  <SelectValue placeholder="Seleccionar comercial..." />
                </SelectTrigger>
                <SelectContent>
                  {#each comerciales as c}
                    <SelectItem value={c} label={c}>
                      <div class="flex items-center gap-2">
                        <User class="w-3.5 h-3.5 text-muted-foreground" />
                        <span>{c}</span>
                      </div>
                    </SelectItem>
                  {/each}
                </SelectContent>
              </Select>
            </div>

            <!-- Cliente Corporativo (Con predictivo) -->
            <div class="flex flex-col space-y-1.5 relative">
              <label for="cliente" class="text-xs font-semibold text-muted-foreground flex items-center justify-between">
                <span class="flex items-center gap-1.5">
                  <Building2 class="w-3.5 h-3.5" /> Cliente Corporativo <span class="text-destructive">*</span>
                </span>
                {#if cliente.trim()}
                  <span class="text-[10px] text-muted-foreground font-normal">Escribe para autocompletar</span>
                {/if}
              </label>
              <div class="relative">
                <input
                  id="cliente"
                  type="text"
                  bind:value={cliente}
                  onfocus={() => (mostrarSugerencias = true)}
                  onblur={() => setTimeout(() => (mostrarSugerencias = false), 200)}
                  placeholder="Escribe el nombre del cliente..."
                  class="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1 text-xs font-medium text-foreground shadow-2xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              {#if mostrarSugerencias && sugerenciasFiltradas.length > 0}
                <div
                  class="absolute top-[62px] left-0 w-full bg-popover text-popover-foreground border border-border rounded-xl max-h-48 overflow-y-auto shadow-lg z-50 divide-y divide-border/60"
                  transition:slide={{ duration: 150 }}
                >
                  {#each sugerenciasFiltradas as sug}
                    <button
                      type="button"
                      onclick={() => seleccionarCliente(sug)}
                      class="w-full text-left px-3.5 py-2.5 text-xs font-medium hover:bg-accent hover:text-accent-foreground transition-colors flex items-center justify-between group cursor-pointer border-none bg-transparent"
                    >
                      <span class="flex items-center gap-2">
                        <Building2 class="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary" />
                        {sug}
                      </span>
                      <span class="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">Seleccionar</span>
                    </button>
                  {/each}
                </div>
              {/if}
            </div>

            <!-- Fecha Límite de Salida -->
            <div class="flex flex-col space-y-1.5">
              <label for="fechaSalida" class="text-xs font-semibold text-muted-foreground flex items-center justify-between">
                <span class="flex items-center gap-1.5">
                  <Calendar class="w-3.5 h-3.5" /> Fecha Límite de Salida <span class="text-destructive">*</span>
                </span>
                {#if diasPlazoTexto}
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-muted text-foreground border border-border">
                    {diasPlazoTexto}
                  </span>
                {/if}
              </label>
              <input
                id="fechaSalida"
                type="date"
                bind:value={fechaSalida}
                class="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1 text-xs font-medium text-foreground shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>

            <!-- Diseñador / Preimpresión -->
            <div class="flex flex-col space-y-1.5">
              <label class="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Palette class="w-3.5 h-3.5" /> Diseñador / Preimpresión
              </label>
              <Select bind:value={diseñador}>
                <SelectTrigger class="h-9 rounded-xl">
                  <SelectValue placeholder="Sin asignar (opcional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Sin asignar" label="Sin asignar">Sin asignar</SelectItem>
                  {#each LISTA_DISENADORES as dis}
                    <SelectItem value={dis} label={dis}>{dis}</SelectItem>
                  {/each}
                </SelectContent>
              </Select>
            </div>

            <!-- Prioridad en Taller -->
            <div class="flex flex-col space-y-1.5">
              <span class="text-xs font-semibold text-muted-foreground">Prioridad en Taller</span>
              <div class="grid grid-cols-3 gap-1.5">
                {#each ["Normal", "Alta", "Urgente"] as p}
                  <button
                    type="button"
                    onclick={() => (prioridad = p)}
                    class="h-9 rounded-xl border text-xs font-semibold transition-all cursor-pointer
                      {prioridad === p
                        ? p === 'Urgente'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                          : p === 'Alta'
                            ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                            : 'bg-primary text-primary-foreground border-primary shadow-xs'
                        : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                  >
                    {p}
                  </button>
                {/each}
              </div>
            </div>

          </div>
        </CardContent>
      </Card>

      <!-- Modalidad de Distribución -->
      <Card class="border-border/80 shadow-2xs">
        <CardHeader class="pb-3">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <Truck class="w-4 h-4" />
              </div>
              <div>
                <CardTitle class="text-base font-semibold">Logística y Entrega</CardTitle>
                <CardDescription class="text-xs text-muted-foreground">
                  Define cómo se entregará el pedido terminado.
                </CardDescription>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <!-- Tipo de Caja (Aero / Anónima) -->
              <div class="inline-flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border/70">
                <button
                  type="button"
                  onclick={() => (tipoCaja = "aero")}
                  class="px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer {tipoCaja === 'aero'
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'}"
                >
                  Caja Aero
                </button>
                <button
                  type="button"
                  onclick={() => (tipoCaja = "anonima")}
                  class="px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer {tipoCaja === 'anonima'
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'}"
                >
                  Caja Anónima
                </button>
              </div>

              <label class="flex items-center gap-2 cursor-pointer text-xs font-medium text-muted-foreground select-none hover:text-foreground transition-colors">
                <input
                  type="checkbox"
                  bind:checked={albaranAnonimo}
                  class="h-4 w-4 rounded border-input text-primary focus:ring-ring accent-primary cursor-pointer"
                />
                <span>Albarán Anónimo</span>
              </label>
            </div>
          </div>
        </CardHeader>
        <CardContent class="space-y-4">
          
          <!-- Segmented Control de Entrega (Unificado Taller y Almacén) -->
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              onclick={() => (tipoEntrega = "taller")}
              class="flex items-center justify-center gap-2 h-10 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer {tipoEntrega === 'taller' || tipoEntrega === 'almacen'
                ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
            >
              <Store class="w-3.5 h-3.5" />
              <span>Recogida Taller / Almacén</span>
            </button>
            <button
              type="button"
              onclick={() => (tipoEntrega = "envio")}
              class="flex items-center justify-center gap-2 h-10 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer {tipoEntrega === 'envio'
                ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
            >
              <Truck class="w-3.5 h-3.5" />
              <span>Se Envía Fuera</span>
            </button>
          </div>

          <!-- Si es Envío Fuera -->
          {#if tipoEntrega === "envio"}
            <div class="space-y-3 pt-2" transition:slide={{ duration: 150 }}>
              
              {#if cargandoDirecciones}
                <div class="flex items-center gap-2 text-xs text-muted-foreground py-2">
                  <Loader2 class="w-3.5 h-3.5 animate-spin text-primary" />
                  <span>Buscando direcciones registradas para este cliente...</span>
                </div>
              {:else if direccionesCliente.length > 0}
                <div class="space-y-2 bg-muted/40 border border-border/80 p-3.5 rounded-xl">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <MapPin class="w-3.5 h-3.5 text-primary" /> Direcciones registradas ({cliente})
                    </span>
                    <span class="text-[10px] text-muted-foreground">Haz clic para asignar</span>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                    {#each direccionesCliente as dir}
                      <button
                        type="button"
                        onclick={() => {
                          const formateada = `${dir.calle}, ${dir.codigoPostal} ${dir.ciudad}${dir.provincia ? ` (${dir.provincia})` : ""}, ${dir.pais}`;
                          direccionEntrega = formateada;
                        }}
                        class="p-2.5 rounded-xl border text-left flex flex-col justify-start transition-all cursor-pointer select-none {direccionEntrega.startsWith(dir.calle)
                          ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary/20'
                          : 'border-border bg-card text-muted-foreground hover:border-primary/50 hover:bg-accent/50'}"
                      >
                        <span class="font-semibold text-xs text-foreground truncate w-full flex items-center gap-1">
                          <MapPin class="w-3 h-3 text-muted-foreground flex-shrink-0" />
                          {dir.calle}
                        </span>
                        <span class="text-[11px] text-muted-foreground truncate w-full pl-4">
                          {dir.codigoPostal} {dir.ciudad}
                        </span>
                        {#if dir.notas}
                          <span class="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5 truncate w-full italic pl-4">
                            *{dir.notas}
                          </span>
                        {/if}
                      </button>
                    {/each}
                  </div>
                </div>
              {/if}

              <div class="flex flex-col space-y-1.5">
                <label for="direccion" class="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                  <MapPin class="w-3.5 h-3.5" /> Dirección de Entrega Completa
                </label>
                <input
                  id="direccion"
                  type="text"
                  bind:value={direccionEntrega}
                  placeholder="Calle, Número, Código Postal, Localidad..."
                  class="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1 text-xs font-medium text-foreground shadow-2xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
            </div>
          {/if}

        </CardContent>
      </Card>

    </div>
  {/if}

  <!-- ========================================================================= -->
  <!-- PASO 2: PRODUCCIÓN & DESGLOSE -->
  <!-- ========================================================================= -->
  {#if pasoActual === 2}
    <div class="space-y-5" in:fade={{ duration: 150 }}>

      <!-- Barra discreta de Plantillas Rápidas -->
      <div class="flex flex-wrap items-center justify-between gap-2 bg-card border border-border/80 px-4 py-2.5 rounded-2xl shadow-2xs">
        <div class="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <Sparkles class="w-3.5 h-3.5 text-primary" />
          <span>Plantillas rápidas:</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          {#each plantillasRapidas as pl (pl.id)}
            <button
              type="button"
              onclick={pl.aplicar}
              class="px-2.5 py-1 rounded-lg border border-border bg-muted/40 hover:bg-primary hover:text-primary-foreground hover:border-primary text-[11px] font-semibold text-foreground transition-all cursor-pointer"
            >
              {pl.label}
            </button>
          {/each}
        </div>
      </div>

      <!-- Maquinaria / Área Principal -->
      <Card class="border-border/80 shadow-2xs">
        <CardHeader class="pb-3">
          <div class="flex items-center gap-2">
            <div class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Layers class="w-4 h-4" />
            </div>
            <div>
              <CardTitle class="text-base font-semibold">Área y Maquinaria Principal</CardTitle>
              <CardDescription class="text-xs text-muted-foreground">
                Selecciona uno o varios centros de trabajo (ej. Digital, Offset, DTF, Subcontrata/TS).
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div class="space-y-3">
            <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2 bg-muted/40 p-2 rounded-2xl border border-border/60">
              {#each areasImpresion as item}
                <button
                  type="button"
                  onclick={() => toggleArea(item)}
                  class="py-2.5 px-2 rounded-xl text-xs font-semibold transition-all text-center cursor-pointer border-none {areasSeleccionadas.includes(item)
                    ? 'bg-primary text-primary-foreground shadow-sm scale-102 ring-2 ring-primary/20'
                    : 'text-muted-foreground hover:text-foreground hover:bg-background/80 bg-transparent'}"
                >
                  <span class="flex items-center justify-center gap-1">
                    {#if areasSeleccionadas.includes(item)}
                      <Check class="w-3 h-3" strokeWidth={3} />
                    {/if}
                    {item}
                  </span>
                </button>
              {/each}
            </div>

            <!-- Recuadro dinámico para Empresa Subcontratada (editable + sugerencias reales) -->
            {#if tieneSubcontrata}
              <div
                class="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-2.5"
                transition:slide={{ duration: 150 }}
              >
                <div class="flex items-center justify-between flex-wrap gap-2">
                  <label for="empresaSubcontrata" class="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                    <Handshake class="w-4 h-4 text-amber-600 dark:text-amber-400" /> Proveedor / Taller de Subcontrata (TS)
                  </label>
                  <div class="flex flex-wrap items-center gap-1.5">
                    {#each PROVEEDORES_SUBCONTRATA_SUGERIDOS as prov}
                      <button
                        type="button"
                        onclick={() => (empresaSubcontrata = prov)}
                        class="px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer {empresaSubcontrata.toLowerCase() === prov.toLowerCase()
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-background/80 text-amber-800 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20'}"
                      >
                        {prov}
                      </button>
                    {/each}
                  </div>
                </div>
                <input
                  id="empresaSubcontrata"
                  type="text"
                  bind:value={empresaSubcontrata}
                  placeholder="Escribe el proveedor externo (ej: Gráficas 314, Roly...)..."
                  class="flex h-9 w-full sm:w-96 rounded-xl border border-amber-500/30 bg-background px-3 py-1 text-xs font-medium text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-500"
                />
              </div>
            {/if}
          </div>
        </CardContent>
      </Card>

      <!-- Descripción General, Medidas y Desgloses -->
      <Card class="border-border/80 shadow-2xs">
        <CardHeader class="pb-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <FileText class="w-4 h-4" />
              </div>
              <div>
                <CardTitle class="text-base font-semibold">Descripción, Medidas y Desglose</CardTitle>
                <CardDescription class="text-xs text-muted-foreground">
                  Estructura directa del parte: título, referencia de pedido, medidas (mm) y líneas de cantidad.
                </CardDescription>
              </div>
            </div>
            {#if totalUnidadesDesglose > 0}
              <Badge variant="secondary" class="font-mono text-xs font-bold px-3 py-1">
                Total: {totalUnidadesDesglose.toLocaleString()} uds
              </Badge>
            {/if}
          </div>
        </CardHeader>
        <CardContent class="space-y-5">

          <!-- Fila 1: Descripción General + Ref / Nº Pedido Cliente -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="md:col-span-2 flex flex-col space-y-1.5">
              <label for="descripcionGeneral" class="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Tag class="w-3.5 h-3.5" /> Descripción General del Trabajo
              </label>
              <input
                id="descripcionGeneral"
                type="text"
                bind:value={descripcionGeneral}
                placeholder="Ej: TARJETA DE VISITA, CAJA DE ACEITE PEQUEÑA, MINUTA DE PABLO Y LAURA..."
                class="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1 text-xs font-medium text-foreground shadow-2xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>

            <div class="flex flex-col space-y-1.5">
              <label for="pedidoCliente" class="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Hash class="w-3.5 h-3.5" /> Nº Pedido / Ref. Cliente <span class="text-[10px] font-normal opacity-75">(opc.)</span>
              </label>
              <input
                id="pedidoCliente"
                type="text"
                bind:value={pedidoCliente}
                placeholder="Ej: PEDIDO 06806 / WEB 45365"
                class="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1 font-mono text-xs font-medium text-foreground shadow-2xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </div>

          <!-- Fila 2: Medidas Generales (Tamaño A / C / F en mm) y Nº Páginas -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-muted/30 p-3 rounded-2xl border border-border/60">
            <div class="flex flex-col space-y-1">
              <label for="tamanoA" class="text-[11px] font-semibold text-muted-foreground">Tamaño A (Abierto mm)</label>
              <input
                id="tamanoA"
                type="text"
                bind:value={tamanoA}
                placeholder="Ej: 282x343"
                class="h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div class="flex flex-col space-y-1">
              <label for="tamanoC" class="text-[11px] font-semibold text-muted-foreground">Tamaño C (Cerrado mm)</label>
              <input
                id="tamanoC"
                type="text"
                bind:value={tamanoC}
                placeholder="Ej: 148x210"
                class="h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div class="flex flex-col space-y-1">
              <label for="tamanoF" class="text-[11px] font-semibold text-muted-foreground">Tamaño F (Final mm)</label>
              <input
                id="tamanoF"
                type="text"
                bind:value={tamanoF}
                placeholder="Ej: 85x55"
                class="h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div class="flex flex-col space-y-1">
              <label for="numPaginas" class="text-[11px] font-semibold text-muted-foreground">Nº Páginas</label>
              <input
                id="numPaginas"
                type="text"
                bind:value={numPaginas}
                placeholder="Ej: 16 págs"
                class="h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </div>

          <!-- Tabla de Desglose de Líneas (Estilo Excel) -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-foreground">
                Cantidades y Desglose por Líneas
                <span class="text-[11px] font-normal text-muted-foreground ml-1">(pulsa Enter al final para añadir otra fila)</span>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onclick={agregarFilaDesglose}
                class="gap-1.5 text-xs h-8 rounded-lg"
              >
                <Plus class="w-3.5 h-3.5" /> Añadir Línea
              </Button>
            </div>

            <!-- Encabezados de la Tabla -->
            <div class="hidden sm:flex items-center gap-2 px-2.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              <span class="w-6 flex-shrink-0 text-center">#</span>
              <span class="flex-1">Concepto / Variante</span>
              <span class="w-24 text-center flex-shrink-0">Cantidad</span>
              <span class="w-28 text-center flex-shrink-0">Medida (opc.)</span>
              <span class="w-20 text-center flex-shrink-0">Tintas</span>
              {#if tieneSubcontrata}
                <span class="w-16 text-center text-amber-600 dark:text-amber-400 font-bold flex-shrink-0">
                  TS
                </span>
              {/if}
              <span class="w-8 flex-shrink-0"></span>
            </div>

            <div class="space-y-2">
              {#each desgloses as item, idx}
                <div
                  class="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-muted/40 p-2 rounded-xl border border-border/80 transition-all hover:border-border {item.subcontratado ? 'border-amber-500/40 bg-amber-500/5' : ''}"
                  transition:slide={{ duration: 150 }}
                >
                  <div class="flex items-center justify-center w-6 h-6 rounded-lg bg-background text-[11px] font-semibold text-muted-foreground shadow-2xs flex-shrink-0">
                    {idx + 1}
                  </div>
                  <input
                    type="text"
                    bind:value={item.descripcionProducto}
                    onkeydown={(e) => handleDesgloseKeydown(e, idx)}
                    placeholder={desgloses.length === 1
                      ? "Opcional si es 1 solo producto (usa la descripción general)..."
                      : "Ej: BANQUETE, MESEROS, MAGNESIO PERFORMANCE..."}
                    class="flex-1 min-w-[160px] h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />

                  <!-- Cantidad -->
                  <input
                    type="number"
                    bind:value={item.cantidad}
                    onkeydown={(e) => handleDesgloseKeydown(e, idx)}
                    placeholder="Cant."
                    class="w-24 h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-mono font-semibold text-center text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex-shrink-0"
                  />

                  <!-- Medida por línea (opcional) -->
                  <input
                    type="text"
                    bind:value={item.medida}
                    onkeydown={(e) => handleDesgloseKeydown(e, idx)}
                    placeholder="120x220"
                    class="w-28 h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-mono text-center text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex-shrink-0"
                  />

                  <!-- Tintas por línea (opcional) -->
                  <input
                    type="text"
                    bind:value={item.tintas}
                    onkeydown={(e) => handleDesgloseKeydown(e, idx)}
                    placeholder="4+0"
                    class="w-20 h-9 rounded-lg border border-input bg-background px-2 text-xs font-mono text-center text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex-shrink-0"
                  />

                  <!-- Subcontratar -->
                  {#if tieneSubcontrata}
                    <div class="w-16 flex items-center justify-center flex-shrink-0">
                      <label
                        class="flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer transition-all hover:bg-amber-500/15 {item.subcontratado ? 'bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/30' : 'text-muted-foreground/60 hover:text-foreground'}"
                        title="Marcar si esta línea se deriva a taller externo (TS)"
                      >
                        <input
                          type="checkbox"
                          bind:checked={item.subcontratado}
                          class="h-4 w-4 rounded border-border accent-amber-600 cursor-pointer transition-transform active:scale-90"
                        />
                      </label>
                    </div>
                  {/if}

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onclick={() => eliminarFilaDesglose(idx)}
                    disabled={desgloses.length === 1}
                    class="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg flex-shrink-0"
                  >
                    <Trash2 class="w-3.5 h-3.5" />
                  </Button>
                </div>
              {/each}
            </div>
          </div>

          <!-- Observaciones de Taller + Chips rápidos de 1 clic -->
          <div class="space-y-2 pt-1 border-t border-border/60">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label for="observacionesTaller" class="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Info class="w-3.5 h-3.5" /> Observaciones de Taller / Notas de Producción
              </label>
              <div class="flex flex-wrap items-center gap-1.5">
                {#each CHIPS_OBSERVACIONES_TALLER as chip}
                  {@const activo = observacionesTaller.toLowerCase().includes(chip.toLowerCase())}
                  <button
                    type="button"
                    onclick={() => toggleChipObservacion(chip)}
                    class="px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer {activo
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground hover:bg-accent'}"
                  >
                    {activo ? "✓ " : "+ "}{chip}
                  </button>
                {/each}
              </div>
            </div>
            <textarea
              id="observacionesTaller"
              rows={2}
              bind:value={observacionesTaller}
              placeholder="Ej: 5 modelos a 50 de cada, cordón oro, troquel nuevo, ver visual en el interior..."
              class="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-y"
            ></textarea>
          </div>

        </CardContent>
      </Card>

    </div>
  {/if}

  <!-- ========================================================================= -->
  <!-- PASO 3: FICHA TÉCNICA (HOMOGÉNEA Y SIN DUPLICIDADES) -->
  <!-- ========================================================================= -->
  {#if pasoActual === 3}
    <div class="space-y-5" in:fade={{ duration: 150 }}>

      <!-- 1. Soportes y Tintas -->
      <Card class="border-border/80 shadow-2xs">
        <CardHeader class="pb-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <Palette class="w-4 h-4" />
              </div>
              <div>
                <CardTitle class="text-base font-semibold">Soporte y Tintas</CardTitle>
                <CardDescription class="text-xs text-muted-foreground">
                  Material principal, gramaje y esquema de tintas. Activa portada solo si difiere del interior.
                </CardDescription>
              </div>
            </div>

            <button
              type="button"
              onclick={() => (tienePortadaDistinta = !tienePortadaDistinta)}
              class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer {tienePortadaDistinta
                ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
            >
              <BookOpen class="w-3.5 h-3.5" />
              <span>{tienePortadaDistinta ? "Portada distinta activa" : "+ Portada distinta al interior"}</span>
            </button>
          </div>
        </CardHeader>

        <CardContent class="space-y-4">
          <div class="grid grid-cols-1 {tienePortadaDistinta ? 'md:grid-cols-2' : ''} gap-5">

            <!-- Soporte Principal / Interior -->
            <div class="bg-muted/35 p-4 rounded-2xl border border-border/70 space-y-3.5">
              <div class="flex items-center justify-between border-b border-border/60 pb-2">
                <span class="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
                  <FileText class="w-3.5 h-3.5" /> {tienePortadaDistinta ? "Interior" : "Soporte y Tintas Generales"}
                </span>
                {#if colorInterior || tieneTintasPorLinea}
                  <Badge variant="secondary" class="font-mono text-[10px]">
                    {colorInterior || "Ver desglose"}
                  </Badge>
                {/if}
              </div>

              <!-- Soporte escribible + chips rápidos -->
              <div class="space-y-2">
                <label for="papelInterior" class="text-[11px] font-semibold text-muted-foreground">
                  {tienePortadaDistinta ? "Papel / Soporte Interior" : "Soporte / Papel / Material"}
                </label>
                <input
                  id="papelInterior"
                  type="text"
                  bind:value={papelInterior}
                  placeholder="Ej: MATE DE 300 GRS, FOLDING 295 GRS, EN ROLLO MATE, VINILO, PROVEEDOR ROLY..."
                  class="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1 text-xs font-medium text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
                <div class="flex flex-wrap gap-1.5">
                  {#each soportesRapidos as sop}
                    <button
                      type="button"
                      onclick={() => (papelInterior = sop)}
                      class="px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer {papelInterior.toUpperCase() === sop.toUpperCase()
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground border-border hover:text-foreground hover:bg-accent'}"
                    >
                      {sop}
                    </button>
                  {/each}
                </div>
              </div>

              <!-- Tintas generales (sincronizado con Paso 2) -->
              <div class="space-y-2 pt-1">
                <span class="text-[11px] font-semibold text-muted-foreground block">
                  {tienePortadaDistinta ? "Tintas Interior" : "Tintas"}
                </span>

                {#if tieneTintasPorLinea && !colorInterior}
                  <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[11px] text-blue-700 dark:text-blue-300 font-medium">
                    <span>
                      Ya definiste tintas por línea en el Paso 2 ({[...new Set(tintasEnLineas)].join(", ")}). Se imprimirá <strong>VER PARTE SUPERIOR</strong>.
                    </span>
                  </div>
                {/if}

                <div class="flex flex-wrap gap-1.5">
                  {#each opcionesColor as c}
                    <button
                      type="button"
                      onclick={() => (colorInterior = colorInterior === c ? "" : c)}
                      class="h-8 px-3 rounded-lg border text-xs font-mono font-semibold transition-all cursor-pointer {colorInterior === c
                        ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                        : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                    >
                      {c}
                    </button>
                  {/each}
                </div>
              </div>

              <!-- Pantones Interior -->
              {#if requiereConfigurarTintasInterior}
                <div class="space-y-2 pt-2 border-t border-border/50" transition:slide={{ duration: 150 }}>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-semibold text-muted-foreground">Tintas especiales / Pantone</span>
                    <div class="inline-flex gap-1 bg-background p-0.5 rounded-lg border border-border">
                      <button
                        type="button"
                        onclick={() => (tipoTintaInterior = "estandar")}
                        class="px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer {tipoTintaInterior === 'estandar' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}"
                      >
                        Estándar
                      </button>
                      <button
                        type="button"
                        onclick={() => (tipoTintaInterior = "pantone")}
                        class="px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer {tipoTintaInterior === 'pantone' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}"
                      >
                        Pantone
                      </button>
                    </div>
                  </div>

                  {#if tipoTintaInterior === "pantone" || colorInterior === "Pantone"}
                    <div class="space-y-2 pt-1" transition:slide={{ duration: 150 }}>
                      <div class="flex gap-2">
                        <input
                          type="text"
                          bind:value={inputPantoneInterior}
                          onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); añadirPantoneInterior(); } }}
                          placeholder="Código Pantone (Ej: 286C)"
                          class="flex-1 h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-mono text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onclick={añadirPantoneInterior}
                          class="h-8 text-xs font-semibold px-3"
                        >
                          Añadir
                        </Button>
                      </div>

                      {#if listaPantonesInterior.length > 0}
                        <div class="flex flex-wrap gap-1.5">
                          {#each listaPantonesInterior as p, idx}
                            <Badge variant="outline" class="font-mono text-[10px] pl-2 pr-1 py-0.5 gap-1 bg-background border-primary/30 text-primary">
                              <span>P. {p}</span>
                              <button
                                type="button"
                                onclick={() => eliminarPantoneInterior(idx)}
                                class="text-muted-foreground hover:text-destructive rounded-full p-0.5 cursor-pointer"
                              >
                                <X class="w-3 h-3" />
                              </button>
                            </Badge>
                          {/each}
                        </div>
                      {/if}
                    </div>
                  {/if}
                </div>
              {/if}
            </div>

            <!-- Portada (solo visible si tienePortadaDistinta está activo) -->
            {#if tienePortadaDistinta}
              <div class="bg-muted/35 p-4 rounded-2xl border border-border/70 space-y-3.5" transition:slide={{ duration: 150 }}>
                <div class="flex items-center justify-between border-b border-border/60 pb-2">
                  <span class="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <BookOpen class="w-3.5 h-3.5" /> Portada
                  </span>
                  {#if colorPortada}
                    <Badge variant="secondary" class="font-mono text-[10px]">{colorPortada}</Badge>
                  {/if}
                </div>

                <div class="space-y-2">
                  <label for="papelPortada" class="text-[11px] font-semibold text-muted-foreground">Papel / Soporte Portada</label>
                  <input
                    id="papelPortada"
                    type="text"
                    bind:value={papelPortada}
                    placeholder="Ej: ESTUCADO MATE 300 GRS, CARTULINA GRÁFICA..."
                    class="flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1 text-xs font-medium text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                  <div class="flex flex-wrap gap-1.5">
                    {#each ["MATE DE 300 GRS", "MATE DE 350 GRS", "BRILLO 300 GRS", "CARTULINA 250 GRS"] as sopP}
                      <button
                        type="button"
                        onclick={() => (papelPortada = sopP)}
                        class="px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer {papelPortada.toUpperCase() === sopP.toUpperCase()
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background text-muted-foreground border-border hover:text-foreground hover:bg-accent'}"
                      >
                        {sopP}
                      </button>
                    {/each}
                  </div>
                </div>

                <div class="space-y-2 pt-1">
                  <span class="text-[11px] font-semibold text-muted-foreground block">Tintas Portada</span>
                  <div class="flex flex-wrap gap-1.5">
                    {#each opcionesColor as c}
                      <button
                        type="button"
                        onclick={() => (colorPortada = colorPortada === c ? "" : c)}
                        class="h-8 px-3 rounded-lg border text-xs font-mono font-semibold transition-all cursor-pointer {colorPortada === c
                          ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                          : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                      >
                        {c}
                      </button>
                    {/each}
                  </div>
                </div>

                {#if requiereConfigurarTintasPortada}
                  <div class="space-y-2 pt-2 border-t border-border/50" transition:slide={{ duration: 150 }}>
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-[11px] font-semibold text-muted-foreground">Tintas especiales / Pantone</span>
                      <div class="inline-flex gap-1 bg-background p-0.5 rounded-lg border border-border">
                        <button
                          type="button"
                          onclick={() => (tipoTintaPortada = "estandar")}
                          class="px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer {tipoTintaPortada === 'estandar' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}"
                        >
                          Estándar
                        </button>
                        <button
                          type="button"
                          onclick={() => (tipoTintaPortada = "pantone")}
                          class="px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer {tipoTintaPortada === 'pantone' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}"
                        >
                          Pantone
                        </button>
                      </div>
                    </div>

                    {#if tipoTintaPortada === "pantone" || colorPortada === "Pantone"}
                      <div class="space-y-2 pt-1" transition:slide={{ duration: 150 }}>
                        <div class="flex gap-2">
                          <input
                            type="text"
                            bind:value={inputPantonePortada}
                            onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); añadirPantonePortada(); } }}
                            placeholder="Código Pantone (Ej: 485C)"
                            class="flex-1 h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-mono text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onclick={añadirPantonePortada}
                            class="h-8 text-xs font-semibold px-3"
                          >
                            Añadir
                          </Button>
                        </div>

                        {#if listaPantonesPortada.length > 0}
                          <div class="flex flex-wrap gap-1.5">
                            {#each listaPantonesPortada as p, idx}
                              <Badge variant="outline" class="font-mono text-[10px] pl-2 pr-1 py-0.5 gap-1 bg-background border-primary/30 text-primary">
                                <span>P. {p}</span>
                                <button
                                  type="button"
                                  onclick={() => eliminarPantonePortada(idx)}
                                  class="text-muted-foreground hover:text-destructive rounded-full p-0.5 cursor-pointer"
                                >
                                  <X class="w-3 h-3" />
                                </button>
                              </Badge>
                            {/each}
                          </div>
                        {/if}
                      </div>
                    {/if}
                  </div>
                {/if}
              </div>
            {/if}

          </div>
        </CardContent>
      </Card>

      <!-- 2. Laminado y Acabados de Superficie -->
      <Card class="border-border/80 shadow-2xs">
        <CardHeader class="pb-3">
          <div class="flex items-center gap-2">
            <div class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <SlidersHorizontal class="w-4 h-4" />
            </div>
            <div>
              <CardTitle class="text-base font-semibold">Laminado y Acabados Especiales</CardTitle>
              <CardDescription class="text-xs text-muted-foreground">
                Plastificado por caras, barnices UV / sobreimpresión y estamping.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent class="space-y-5">

          <!-- Selector de Laminado (resaltado en negro) -->
          <div class="space-y-3">
            <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">Laminado</span>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {#each ["Sin laminado", "1 cara", "2 caras", "2 caras diferentes"] as opcionLam}
                <button
                  type="button"
                  onclick={() => (laminadoTipo = opcionLam)}
                  class="h-9 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer {laminadoTipo === opcionLam
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                >
                  {opcionLam}
                </button>
              {/each}
            </div>

            {#if laminadoTipo !== "Sin laminado"}
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-border/60" transition:slide={{ duration: 150 }}>
                <div class="space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      {laminadoTipo === "2 caras" ? "Acabado Ambas Caras" : "Acabado Cara 1"}
                    </span>
                    {#if laminadoTipo === "2 caras"}
                      <Badge variant="secondary" class="text-[10px]">Sincronizado 2 Caras</Badge>
                    {/if}
                  </div>
                  <div class="flex flex-wrap gap-1.5 text-xs">
                    {#each Object.keys(tipoLaminadoCara1) as k}
                      <button
                        type="button"
                        onclick={() => seleccionarLaminadoCara1(k)}
                        class="px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer capitalize {tipoLaminadoCara1[k]
                          ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                          : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                      >
                        {k === "softTouch" ? "Soft Touch" : k === "antiAranazos" ? "Anti Arañazos" : k}
                      </button>
                    {/each}
                  </div>
                </div>

                {#if laminadoTipo === "2 caras diferentes"}
                  <div class="space-y-2" transition:slide={{ duration: 150 }}>
                    <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                      Acabado Cara 2 (Diferente)
                    </span>
                    <div class="flex flex-wrap gap-1.5 text-xs">
                      {#each Object.keys(tipoLaminadoCara2) as k}
                        <button
                          type="button"
                          onclick={() => seleccionarLaminadoCara2(k)}
                          class="px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer capitalize {tipoLaminadoCara2[k]
                            ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                            : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                        >
                          {k === "softTouch" ? "Soft Touch" : k === "antiAranazos" ? "Anti Arañazos" : k}
                        </button>
                      {/each}
                    </div>
                  </div>
                {:else}
                  <div class="space-y-1.5">
                    <label for="laminadoEspecial" class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                      Laminado Especial / Nota <span class="font-normal normal-case opacity-75">(opc.)</span>
                    </label>
                    <input
                      id="laminadoEspecial"
                      type="text"
                      bind:value={laminadoEspecial}
                      placeholder="Ej: Smooth Leather, Laminados varios, Solo portada..."
                      class="flex h-9 w-full rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                  </div>
                {/if}
              </div>
            {/if}
          </div>

          <!-- Barniz UV / Barniz Sobreimpresión / Estamping -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-border/60">
            <div class="space-y-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">Barniz UVI</span>
              <div class="grid grid-cols-3 gap-1.5">
                {#each ["No", "1 cara", "2 caras"] as op}
                  <button
                    type="button"
                    onclick={() => (barnizUVTipo = op)}
                    class="h-8 rounded-lg border text-xs font-semibold transition-all cursor-pointer {barnizUVTipo === op
                      ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                      : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                  >
                    {op}
                  </button>
                {/each}
              </div>
            </div>

            <div class="space-y-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">B. Sobreimpresión</span>
              <div class="grid grid-cols-3 gap-1.5">
                {#each ["No", "1 cara", "2 caras"] as op}
                  <button
                    type="button"
                    onclick={() => (barnizSobreimpresion = op)}
                    class="h-8 rounded-lg border text-xs font-semibold transition-all cursor-pointer {barnizSobreimpresion === op
                      ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                      : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                  >
                    {op}
                  </button>
                {/each}
              </div>
            </div>

            <div class="space-y-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">Estamping</span>
              <div class="grid grid-cols-3 gap-1.5">
                {#each ["No", "1 cara", "2 caras"] as op}
                  <button
                    type="button"
                    onclick={() => (estampingTipo = op)}
                    class="h-8 rounded-lg border text-xs font-semibold transition-all cursor-pointer {estampingTipo === op
                      ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                      : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                  >
                    {op}
                  </button>
                {/each}
              </div>
            </div>
          </div>

        </CardContent>
      </Card>

      <!-- 3. Mecanizado (siempre visible, en chips rápidos) -->
      <Card class="border-border/80 shadow-2xs">
        <CardHeader class="pb-3">
          <div class="flex items-center gap-2">
            <div class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Scissors class="w-4 h-4" />
            </div>
            <div>
              <CardTitle class="text-base font-semibold">Mecanizado y Manipulado</CardTitle>
              <CardDescription class="text-xs text-muted-foreground">
                Marca las operaciones de taller que lleva el trabajo.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {#each Object.keys(acabados) as k}
              <button
                type="button"
                onclick={() => (acabados = { ...acabados, [k]: !acabados[k] })}
                class="flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer {acabados[k]
                  ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                  : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
              >
                {#if acabados[k]}
                  <Check class="w-3.5 h-3.5" strokeWidth={2.5} />
                {/if}
                <span>{etiquetasAcabados[k] || k}</span>
              </button>
            {/each}
          </div>
        </CardContent>
      </Card>

      <!-- 4. Encuadernación, Revista Grapada y Talonarios (Plegable — ideal para libros, catálogos, talonarios) -->
      <div class="bg-card border border-border/80 rounded-2xl shadow-2xs overflow-hidden">
        <button
          type="button"
          onclick={() => (mostrarEncuadernacion = !mostrarEncuadernacion)}
          class="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-accent/40 transition-colors cursor-pointer"
        >
          <div class="flex items-center gap-2.5">
            <div class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <BookOpen class="w-4 h-4" />
            </div>
            <div>
              <div class="flex items-center gap-2">
                <span class="text-sm font-semibold text-foreground">Encuadernación, Revista Grapada y Talonarios</span>
                {#if encuadernacionActivaCount > 0}
                  <Badge variant="default" class="text-[10px] px-2 py-0">
                    {encuadernacionActivaCount} activo{encuadernacionActivaCount > 1 ? "s" : ""}
                  </Badge>
                {:else}
                  <span class="text-[11px] text-muted-foreground font-normal">(Solo si aplica)</span>
                {/if}
              </div>
              <p class="text-xs text-muted-foreground">
                Rústica, cosida, cola PUR, espiral, wire-o, revista grapada o talonarios.
              </p>
            </div>
          </div>
          <ChevronDown
            class="w-4 h-4 text-muted-foreground transition-transform duration-200 {mostrarEncuadernacion ? 'rotate-180' : ''}"
          />
        </button>

        {#if mostrarEncuadernacion}
          <div class="px-5 pb-5 pt-3 border-t border-border/60 space-y-4" transition:slide={{ duration: 150 }}>
            <!-- Chips de encuadernación -->
            <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {#each Object.keys(encuadernacion) as k}
                <button
                  type="button"
                  onclick={() => (encuadernacion = { ...encuadernacion, [k]: !encuadernacion[k] })}
                  class="flex items-center justify-center gap-1 h-9 px-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer {encuadernacion[k]
                    ? 'bg-primary text-primary-foreground border-primary shadow-2xs'
                    : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                >
                  {#if encuadernacion[k]}
                    <Check class="w-3 h-3" strokeWidth={2.5} />
                  {/if}
                  <span>{etiquetasEncuadernacion[k] || k}</span>
                </button>
              {/each}
            </div>

            <!-- Espiral / Wire-O + Revista Grapada + Talonarios -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-border/50">
              <div class="space-y-1">
                <label for="espiralColor" class="text-[11px] font-semibold text-muted-foreground">Espiral (color/paso)</label>
                <input
                  id="espiralColor"
                  type="text"
                  bind:value={espiralColor}
                  placeholder="Ej: Negro, Blanco..."
                  class="flex h-8 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div class="space-y-1">
                <label for="wireOColor" class="text-[11px] font-semibold text-muted-foreground">Wire-O (color)</label>
                <input
                  id="wireOColor"
                  type="text"
                  bind:value={wireOColor}
                  placeholder="Ej: Plata, Negro..."
                  class="flex h-8 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div class="space-y-1">
                <span class="text-[11px] font-semibold text-muted-foreground block">Revista Grapada</span>
                <div class="grid grid-cols-3 gap-1">
                  {#each ["No", "Normal", "Omega"] as op}
                    <button
                      type="button"
                      onclick={() => (grapadoTipo = op)}
                      class="h-8 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer {grapadoTipo === op
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                    >
                      {op}
                    </button>
                  {/each}
                </div>
              </div>

              <div class="space-y-1">
                <span class="text-[11px] font-semibold text-muted-foreground block">Talonarios</span>
                <div class="grid grid-cols-3 gap-1">
                  {#each ["No", "Grapado", "Pegado"] as op}
                    <button
                      type="button"
                      onclick={() => (talonariosTipo = op)}
                      class="h-8 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer {talonariosTipo === op
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground border-input hover:text-foreground hover:bg-accent'}"
                    >
                      {op}
                    </button>
                  {/each}
                </div>
              </div>
            </div>
          </div>
        {/if}
      </div>

    </div>
  {/if}

  <!-- ========================================================================= -->
  <!-- BARRA INFERIOR DE NAVEGACIÓN Y ACCIONES -->
  <!-- ========================================================================= -->
  <div class="flex items-center justify-between pt-2 border-t border-border/60">
    <Button
      type="button"
      variant="outline"
      onclick={irAlAnterior}
      disabled={pasoActual === 1 || guardandoDato}
      class="gap-2 text-xs h-10 px-4 rounded-xl"
    >
      <ArrowLeft class="w-4 h-4" /> Atrás
    </Button>

    {#if pasoActual === 1}
      <Button
        type="button"
        variant="default"
        onclick={irAlSiguiente}
        class="gap-2 text-xs h-10 px-5 rounded-xl shadow-xs"
      >
        Continuar <ArrowRight class="w-4 h-4" />
      </Button>
    {:else if pasoActual === 2}
      <div class="flex items-center gap-2.5 flex-wrap justify-end">
        <Button
          type="button"
          variant="outline"
          onclick={irAlSiguiente}
          disabled={guardandoDato}
          class="gap-2 text-xs h-10 px-4 rounded-xl"
        >
          Ficha Técnica (Opcional) <ArrowRight class="w-4 h-4" />
        </Button>
        <Button
          type="button"
          variant="default"
          onclick={procesarEnvio}
          disabled={guardandoDato}
          class="gap-2 text-xs h-10 px-5 rounded-xl shadow-md"
        >
          {#if guardandoDato}
            <Loader2 class="w-4 h-4 animate-spin" /> Guardando...
          {:else}
            <Check class="w-4 h-4" /> Guardar parte rápido
          {/if}
        </Button>
      </div>
    {:else}
      <Button
        type="button"
        variant="default"
        onclick={procesarEnvio}
        disabled={guardandoDato}
        class="gap-2 text-xs h-10 px-6 rounded-xl shadow-md"
      >
        {#if guardandoDato}
          <Loader2 class="w-4 h-4 animate-spin" /> Guardando...
        {:else}
          <Printer class="w-4 h-4" /> Guardar y Abrir Ficha A3
        {/if}
      </Button>
    {/if}
  </div>

</div>
