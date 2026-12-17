// src/pages/api/tarea/create.ts
import type { APIRoute } from 'astro';
import { db, Trabajo, DesgloseTrabajo, RegistroActividad, eq, like } from 'astro:db';

export const prerender = false;

async function obtenerSiguienteNumParte(prefijo: string): Promise<string> {
  const partesDelAño = await db
    .select({ numParte: Trabajo.numParte })
    .from(Trabajo)
    .where(like(Trabajo.numParte, `${prefijo}%`));

  let maxNum = 0;
  for (const p of partesDelAño) {
    if (p.numParte && p.numParte.startsWith(prefijo)) {
      const fragmento = p.numParte.split('-')[1];
      const n = fragmento ? parseInt(fragmento, 10) : 0;
      if (!isNaN(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `${prefijo}${(maxNum + 1).toString().padStart(4, '0')}`;
}

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const body = await request.json();
    const {
      numParte: numParteSolicitado,
      workspaceId = 'produccion',
      cliente,
      descripcionGeneral,
      pedidoCliente = '',
      tamanoA = '',
      tamanoC = '',
      tamanoF = '',
      numPaginas = '',
      observacionesTaller = '',
      comercial,
      diseñador = null,
      prioridad = 'Normal',
      fechaSalida,
      tipoEntrega = 'taller',
      direccionEntrega = '',
      albaranAnonimo = false,
      tipoCaja = 'aero',
      area = 'DIGITAL',
      desgloses,
      papelPortada,
      colorPortada,
      tipoTintaPortada,
      listaPantonesPortada = [],
      papelInterior,
      colorInterior,
      tipoTintaInterior,
      listaPantonesInterior = [],
      espiralColor,
      wireOColor,
      grapadoTipo,
      talonariosTipo = '',
      barnizUVTipo,
      barnizSobreimpresion = 'No',
      estampingTipo,
      laminadoTipo,
      laminadoEspecial = '',
      encuadernacion,
      acabados,
      tipoLaminadoCara1,
      tipoLaminadoCara2,
      subcontrata
    } = body;

    if (!cliente || !String(cliente).trim()) {
      return new Response(JSON.stringify({ error: 'El nombre del cliente es obligatorio.' }), { status: 400 });
    }

    const usuarioLogueado = locals.user?.name || locals.user?.email || 'Sistema';

    // Enriquecer color de portada e interior con Pantones si se especificaron
    const colorPortadaFinal =
      Array.isArray(listaPantonesPortada) && listaPantonesPortada.length > 0
        ? `${colorPortada || ''} (${listaPantonesPortada.join(', ')})`.trim()
        : tipoTintaPortada && tipoTintaPortada !== 'estandar' && colorPortada
          ? `${colorPortada} (${tipoTintaPortada})`
          : colorPortada || null;

    const colorInteriorFinal =
      Array.isArray(listaPantonesInterior) && listaPantonesInterior.length > 0
        ? `${colorInterior || ''} (${listaPantonesInterior.join(', ')})`.trim()
        : tipoTintaInterior && tipoTintaInterior !== 'estandar' && colorInterior
          ? `${colorInterior} (${tipoTintaInterior})`
          : colorInterior || null;

    // Extraer especificaciones técnicas por línea (modo compuesto) si existen
    const especificacionesLineas = Array.isArray(desgloses)
      ? desgloses
          .filter((item: any) => item && ((item.descripcionProducto && String(item.descripcionProducto).trim() !== '') || Number(item.cantidad) > 0))
          .map((item: any, idx: number) => {
            const papel = item.papel ? String(item.papel).trim() : '';
            const laminado = item.laminado ? String(item.laminado).trim() : '';
            const acabadosLinea = Array.isArray(item.acabadosLinea) ? item.acabadosLinea.filter(Boolean) : [];
            const notaTecnica = item.notaTecnica ? String(item.notaTecnica).trim() : '';
            if (!papel && !laminado && acabadosLinea.length === 0 && !notaTecnica) return null;
            return { idx, papel, laminado, acabadosLinea, notaTecnica };
          })
          .filter(Boolean)
      : [];

    // Preservar logística, producción y fecha real de entrada dentro de acabadosJson (cero migración de esquema)
    const acabadosConMeta = {
      ...(acabados && typeof acabados === 'object' ? acabados : {}),
      _logistica: {
        tipoEntrega: tipoEntrega || 'taller',
        direccionEntrega: direccionEntrega ? String(direccionEntrega).trim() : '',
        albaranAnonimo: Boolean(albaranAnonimo),
        tipoCaja: tipoCaja === 'anonima' ? 'anonima' : 'aero',
        fechaEntrada: new Date().toLocaleDateString('es-ES')
      },
      _produccion: {
        pedidoCliente: pedidoCliente ? String(pedidoCliente).trim() : '',
        tamanoA: tamanoA ? String(tamanoA).trim() : '',
        tamanoC: tamanoC ? String(tamanoC).trim() : '',
        tamanoF: tamanoF ? String(tamanoF).trim() : '',
        numPaginas: numPaginas ? String(numPaginas).trim() : '',
        observaciones: observacionesTaller ? String(observacionesTaller).trim() : '',
        talonariosTipo: talonariosTipo ? String(talonariosTipo).trim() : '',
        barnizSobreimpresion: barnizSobreimpresion && barnizSobreimpresion !== 'No' ? String(barnizSobreimpresion).trim() : '',
        laminadoEspecial: laminadoEspecial ? String(laminadoEspecial).trim() : '',
        especificacionesLineas,
      }
    };

    const añoActual = new Date().getFullYear().toString().slice(-2);
    const prefijoAño = numParteSolicitado && String(numParteSolicitado).includes('-')
      ? `${String(numParteSolicitado).split('-')[0]}-`
      : `${añoActual}-`;

    let numParteFinal = numParteSolicitado || await obtenerSiguienteNumParte(prefijoAño);
    let reasignadoPorConcurrencia = false;
    let guardado = false;
    let intentos = 0;
    const maxIntentos = 10;

    while (!guardado && intentos < maxIntentos) {
      intentos++;

      const existente = await db
        .select({ numParte: Trabajo.numParte })
        .from(Trabajo)
        .where(eq(Trabajo.numParte, numParteFinal))
        .limit(1);

      if (existente.length > 0) {
        reasignadoPorConcurrencia = true;
        numParteFinal = await obtenerSiguienteNumParte(prefijoAño);
      }

      try {
        await db.insert(Trabajo).values({
          numParte: numParteFinal,
          workspaceId,
          cliente: String(cliente).trim(),
          descripcionGeneral: descripcionGeneral || null,
          comercial: comercial || null,
          diseñador: diseñador || null,
          prioridad: prioridad || 'Normal',
          fechaSalida: fechaSalida || '',
          estado: 'Por hacer',
          area,
          subcontrata: subcontrata || null,
          papelPortada: papelPortada || null,
          colorPortada: colorPortadaFinal,
          papelInterior: papelInterior || null,
          colorInterior: colorInteriorFinal,
          espiralColor: espiralColor || null,
          wireOColor: wireOColor || null,
          grapadoTipo: grapadoTipo || null,
          barnizUVTipo: barnizUVTipo || null,
          estampingTipo: estampingTipo || null,
          laminadoTipo: laminadoTipo || null,
          encuadernacionJson: JSON.stringify(encuadernacion || {}),
          acabadosJson: JSON.stringify(acabadosConMeta),
          laminadoCara1Json: JSON.stringify(tipoLaminadoCara1 || {}),
          laminadoCara2Json: JSON.stringify(tipoLaminadoCara2 || {})
        });

        guardado = true;
      } catch (insertErr: any) {
        const errorMsg = String(insertErr.message || insertErr);
        if (
          errorMsg.includes('UNIQUE') ||
          errorMsg.includes('constraint') ||
          insertErr.code === 'SQLITE_CONSTRAINT' ||
          insertErr.code === 'SQLITE_CONSTRAINT_PRIMARYKEY'
        ) {
          reasignadoPorConcurrencia = true;
          numParteFinal = await obtenerSiguienteNumParte(prefijoAño);
          continue;
        }
        throw insertErr;
      }
    }

    if (!guardado) {
      throw new Error('No se pudo asignar un número de parte único tras múltiples intentos concurrentes.');
    }

    const operacionesExtra: any[] = [];

    if (Array.isArray(desgloses) && desgloses.length > 0) {
      const filas = desgloses
        .filter((item: any) => item && ((item.descripcionProducto && String(item.descripcionProducto).trim() !== '') || Number(item.cantidad) > 0))
        .map((item: any) => {
          const base = String(item.descripcionProducto || descripcionGeneral || 'Producto').trim();
          const extras: string[] = [];
          if (item.medida && String(item.medida).trim()) extras.push(`${String(item.medida).trim()} mm`);
          if (item.tintas && String(item.tintas).trim()) extras.push(String(item.tintas).trim());
          let texto = extras.length > 0 ? `${base} · ${extras.join(' · ')}` : base;
          if (item.subcontratado) {
            texto = `${texto} (Subcontratado${subcontrata ? `: ${subcontrata}` : ''})`;
          }
          return {
            numParte: numParteFinal,
            descripcionProducto: texto,
            cantidad: Number(item.cantidad) || 0
          };
        });

      if (filas.length > 0) {
        operacionesExtra.push(db.insert(DesgloseTrabajo).values(filas));
      }
    }

    const detalleActividad = reasignadoPorConcurrencia
      ? `Se registró el parte #${numParteFinal} para el cliente: ${cliente}. (Reasignado automáticamente desde #${numParteSolicitado}).`
      : `Se registró el parte de trabajo #${numParteFinal} para el cliente: ${cliente}.`;

    operacionesExtra.push(
      db.insert(RegistroActividad).values({
        usuario: usuarioLogueado,
        workspaceId,
        tipo: 'create',
        accion: 'Nuevo Parte de Trabajo',
        detalles: detalleActividad
      })
    );

    await db.batch(operacionesExtra as [any, ...any[]]);

    return new Response(JSON.stringify({
      success: true,
      numParte: numParteFinal,
      reasignado: reasignadoPorConcurrencia,
      originalNumParte: numParteSolicitado
    }), { status: 200 });
  } catch (error: any) {
    console.error('Error al crear parte de trabajo:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
};
