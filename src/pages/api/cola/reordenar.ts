// src/pages/api/cola/reordenar.ts
import { db, Trabajo, RegistroActividad, eq } from 'astro:db';
import type { APIRoute } from 'astro';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const body = await request.json();
    const { items, workspaceId } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return new Response(JSON.stringify({ error: 'Lista de posiciones vacía o inválida' }), { status: 400 });
    }

    const operaciones: any[] = [];

    for (const item of items) {
      if (item.numParte !== undefined && item.ordenCola !== undefined) {
        operaciones.push(
          db.update(Trabajo)
            .set({ ordenCola: Number(item.ordenCola) })
            .where(eq(Trabajo.numParte, String(item.numParte)))
        );
      }
    }

    if (operaciones.length === 0) {
      return new Response(JSON.stringify({ error: 'No hay elementos válidos para reordenar' }), { status: 400 });
    }

    const usuarioLogueado = locals.user?.name || locals.user?.email || 'Encargado Taller';

    operaciones.push(
      db.insert(RegistroActividad).values({
        usuario: usuarioLogueado,
        workspaceId: workspaceId || 'produccion',
        tipo: 'update',
        accion: 'Reordenar Cola',
        detalles: `Se actualizó el orden de ejecución de ${operaciones.length} trabajos en la cola del taller.`
      })
    );

    await db.batch(operaciones as [any, ...any[]]);

    return new Response(JSON.stringify({ success: true, actualizados: operaciones.length - 1 }), { status: 200 });
  } catch (error: any) {
    console.error('❌ Error al reordenar cola:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
};
