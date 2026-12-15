// src/pages/api/eliminar-tarea.ts
import { db, Trabajo, RegistroActividad, DesgloseTrabajo, eq } from 'astro:db';
import type { APIRoute } from 'astro';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const body = await request.json();
    const targetId = body.id || body.numParte;
    const workspaceId = body.workspaceId;

    if (!targetId) {
      return new Response(JSON.stringify({ error: 'Falta el ID del parte' }), { status: 400 });
    }

    const numParteStr = String(targetId).trim();
    const existentes = await db.select().from(Trabajo).where(eq(Trabajo.numParte, numParteStr));
    const wsReal = workspaceId || existentes[0]?.workspaceId || 'produccion';
    const usuarioLogueado = locals.user?.name || locals.user?.email || 'Sistema';

    await db.batch([
      db.delete(DesgloseTrabajo).where(eq(DesgloseTrabajo.numParte, numParteStr)),
      db.delete(Trabajo).where(eq(Trabajo.numParte, numParteStr)),
      db.insert(RegistroActividad).values({
        usuario: usuarioLogueado,
        workspaceId: wsReal,
        tipo: 'delete',
        accion: 'Eliminar Parte',
        detalles: `Se eliminó el parte de trabajo #${numParteStr}${existentes[0]?.cliente ? ` (${existentes[0].cliente})` : ''} y sus líneas de desglose.`
      })
    ]);

    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (error: any) {
    console.error('❌ Error al eliminar tarea en la base de datos:', error);
    return new Response(JSON.stringify({ error: 'No se pudo eliminar el parte de trabajo.' }), { status: 500 });
  }
};
