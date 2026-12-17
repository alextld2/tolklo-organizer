// src/pages/api/actualizar-tarea.ts
import { db, Trabajo, DesgloseTrabajo, RegistroActividad, eq } from 'astro:db';
import type { APIRoute } from 'astro';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const body = await request.json();
    const targetId = body.id || body.numParte;
    const {
      cliente,
      descripcionGeneral,
      fechaSalida,
      estado,
      area,
      comercial,
      diseñador,
      subcontrata,
      prioridad,
      ordenCola,
      desgloses,
      workspaceId,
      papelPortada,
      colorPortada,
      papelInterior,
      colorInterior,
      espiralColor,
      wireOColor,
      grapadoTipo,
      barnizUVTipo,
      estampingTipo,
      laminadoTipo,
      tipoEntrega,
      direccionEntrega,
      albaranAnonimo
    } = body;

    if (!targetId) {
      return new Response(JSON.stringify({ error: 'Falta el ID del parte de trabajo' }), { status: 400 });
    }

    const numParteStr = String(targetId).trim();
    const existentes = await db.select().from(Trabajo).where(eq(Trabajo.numParte, numParteStr));
    if (existentes.length === 0) {
      return new Response(JSON.stringify({ error: 'Parte de trabajo no encontrado' }), { status: 404 });
    }
    const wsReal = workspaceId || existentes[0].workspaceId || 'produccion';

    const camposActualizar: Record<string, any> = {};
    if (cliente !== undefined) camposActualizar.cliente = cliente;
    if (descripcionGeneral !== undefined) camposActualizar.descripcionGeneral = descripcionGeneral;
    if (fechaSalida !== undefined) camposActualizar.fechaSalida = fechaSalida;
    if (estado !== undefined) camposActualizar.estado = estado;
    if (area !== undefined) camposActualizar.area = area;
    if (comercial !== undefined) camposActualizar.comercial = comercial;
    if (diseñador !== undefined) camposActualizar.diseñador = diseñador;
    if (subcontrata !== undefined) camposActualizar.subcontrata = subcontrata;
    if (prioridad !== undefined) camposActualizar.prioridad = prioridad;
    if (ordenCola !== undefined) camposActualizar.ordenCola = Number(ordenCola);
    if (papelPortada !== undefined) camposActualizar.papelPortada = papelPortada || null;
    if (colorPortada !== undefined) camposActualizar.colorPortada = colorPortada || null;
    if (papelInterior !== undefined) camposActualizar.papelInterior = papelInterior || null;
    if (colorInterior !== undefined) camposActualizar.colorInterior = colorInterior || null;
    if (espiralColor !== undefined) camposActualizar.espiralColor = espiralColor || null;
    if (wireOColor !== undefined) camposActualizar.wireOColor = wireOColor || null;
    if (grapadoTipo !== undefined) camposActualizar.grapadoTipo = grapadoTipo || null;
    if (barnizUVTipo !== undefined) camposActualizar.barnizUVTipo = barnizUVTipo || null;
    if (estampingTipo !== undefined) camposActualizar.estampingTipo = estampingTipo || null;
    if (laminadoTipo !== undefined) camposActualizar.laminadoTipo = laminadoTipo || null;

    if (tipoEntrega !== undefined || direccionEntrega !== undefined || albaranAnonimo !== undefined) {
      let acabadosActuales: Record<string, any> = {};
      try {
        if (existentes[0].acabadosJson) {
          acabadosActuales = JSON.parse(existentes[0].acabadosJson) || {};
        }
      } catch {
        acabadosActuales = {};
      }
      const logPrev = acabadosActuales._logistica || {};
      acabadosActuales._logistica = {
        ...logPrev,
        tipoEntrega: tipoEntrega !== undefined ? tipoEntrega : (logPrev.tipoEntrega || 'taller'),
        direccionEntrega: direccionEntrega !== undefined ? String(direccionEntrega).trim() : (logPrev.direccionEntrega || ''),
        albaranAnonimo: albaranAnonimo !== undefined ? Boolean(albaranAnonimo) : Boolean(logPrev.albaranAnonimo),
      };
      camposActualizar.acabadosJson = JSON.stringify(acabadosActuales);
    }

    const operaciones: any[] = [];

    if (Object.keys(camposActualizar).length > 0) {
      operaciones.push(
        db.update(Trabajo)
          .set(camposActualizar)
          .where(eq(Trabajo.numParte, numParteStr))
      );
    }

    if (Array.isArray(desgloses)) {
      operaciones.push(
        db.delete(DesgloseTrabajo).where(eq(DesgloseTrabajo.numParte, numParteStr))
      );
      const filasDesglose = desgloses
        .filter((item: any) => item && item.descripcionProducto && String(item.descripcionProducto).trim() !== '')
        .map((item: any) => ({
          numParte: numParteStr,
          descripcionProducto: String(item.descripcionProducto).trim(),
          cantidad: Number(item.cantidad) || 0
        }));
      if (filasDesglose.length > 0) {
        operaciones.push(db.insert(DesgloseTrabajo).values(filasDesglose));
      }
    }

    const usuarioLogueado = locals.user?.name || locals.user?.email || 'Sistema';
    let resumen = `Se actualizó el parte #${numParteStr}.`;
    if (estado) resumen += ` Estado: ${estado}.`;
    if (prioridad) resumen += ` Prioridad: ${prioridad}.`;
    if (tipoEntrega) {
      const etqEntrega = tipoEntrega === 'reparto' ? 'Reparto propio' : tipoEntrega === 'envio' ? 'Envío mensajería' : 'Recogida taller';
      resumen += ` Entrega: ${etqEntrega}.`;
    }
    if (area) resumen += ` Área: ${area}.`;
    if (cliente) resumen += ` Cliente: ${cliente}.`;

    operaciones.push(
      db.insert(RegistroActividad).values({
        usuario: usuarioLogueado,
        workspaceId: wsReal,
        tipo: 'update',
        accion: 'Actualizar Tarea',
        detalles: resumen
      })
    );

    await db.batch(operaciones as [any, ...any[]]);

    return new Response(
      JSON.stringify({
        success: true,
        numParte: numParteStr,
        ...(camposActualizar.acabadosJson ? { acabadosJson: camposActualizar.acabadosJson } : {}),
      }),
      { status: 200 }
    );
  } catch (error: any) {
    console.error('❌ Error al actualizar tarea en la base de datos:', error);
    return new Response(JSON.stringify({ error: 'No se pudo actualizar el parte de trabajo.' }), { status: 500 });
  }
};
