// src/pages/api/search.json.ts
import type { APIRoute } from 'astro';
import { db, Trabajo, Presupuesto, Albaran, Factura, eq, desc } from 'astro:db';

export const prerender = false;

function normalizarTexto(str: string | null | undefined): string {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const query = url.searchParams.get('q') || '';
  const workspace = url.searchParams.get('workspace') || 'produccion';
  const qNorm = normalizarTexto(query);

  if (qNorm.length < 2) {
    return new Response(JSON.stringify({ clientes: [], tareas: [], documentos: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const clientesUnicos = new Map<string, { nombre: string }>();
    const tareasCoincidentes: any[] = [];
    const documentosCoincidentes: any[] = [];

    if (workspace === 'facturacion') {
      const [presupuestos, albaranes, facturas] = await Promise.all([
        db.select().from(Presupuesto).orderBy(desc(Presupuesto.id)).limit(150),
        db.select().from(Albaran).orderBy(desc(Albaran.id)).limit(150),
        db.select().from(Factura).orderBy(desc(Factura.id)).limit(150)
      ]);

      for (const p of presupuestos) {
        if (normalizarTexto(p.cliente).includes(qNorm) && clientesUnicos.size < 4) {
          clientesUnicos.set(p.cliente, { nombre: p.cliente });
        }
        if (
          documentosCoincidentes.length < 8 &&
          (normalizarTexto(p.codigo).includes(qNorm) ||
            normalizarTexto(p.cliente).includes(qNorm) ||
            normalizarTexto(p.descripcionGeneral).includes(qNorm))
        ) {
          documentosCoincidentes.push({
            tipo: 'Presupuesto',
            codigo: p.codigo,
            cliente: p.cliente,
            estado: p.estado,
            importe: p.total,
            ruta: `/w/facturacion/presupuestos`
          });
        }
      }

      for (const f of facturas) {
        if (normalizarTexto(f.cliente).includes(qNorm) && clientesUnicos.size < 4) {
          clientesUnicos.set(f.cliente, { nombre: f.cliente });
        }
        if (
          documentosCoincidentes.length < 8 &&
          (normalizarTexto(f.numeroFacturaCompleto).includes(qNorm) ||
            normalizarTexto(f.cliente).includes(qNorm) ||
            normalizarTexto(f.clienteNif).includes(qNorm))
        ) {
          documentosCoincidentes.push({
            tipo: 'Factura',
            codigo: f.numeroFacturaCompleto,
            cliente: f.cliente,
            estado: f.estado,
            importe: f.totalFactura,
            ruta: `/w/facturacion/facturacion`
          });
        }
      }

      for (const a of albaranes) {
        if (
          documentosCoincidentes.length < 8 &&
          (normalizarTexto(a.codigo).includes(qNorm) ||
            normalizarTexto(a.cliente).includes(qNorm))
        ) {
          documentosCoincidentes.push({
            tipo: 'Albarán',
            codigo: a.codigo,
            cliente: a.cliente,
            estado: a.estado,
            importe: a.total,
            ruta: `/w/facturacion/albaranes`
          });
        }
      }
    } else {
      const todos = await db
        .select()
        .from(Trabajo)
        .where(eq(Trabajo.workspaceId, workspace));

      for (const t of todos) {
        const matchCliente = normalizarTexto(t.cliente).includes(qNorm);
        const matchParte = normalizarTexto(t.numParte).includes(qNorm);
        const matchDesc = normalizarTexto(t.descripcionGeneral).includes(qNorm);

        if (matchCliente && clientesUnicos.size < 4) {
          clientesUnicos.set(t.cliente, { nombre: t.cliente });
        }

        if ((matchCliente || matchParte || matchDesc) && tareasCoincidentes.length < 6) {
          tareasCoincidentes.push({
            numParte: t.numParte,
            cliente: t.cliente,
            descripcionGeneral: t.descripcionGeneral,
            estado: t.estado,
            comercial: t.comercial,
            diseñador: t.diseñador,
            fechaSalida: t.fechaSalida,
            area: t.area,
            subcontrata: t.subcontrata
          });
        }
      }
    }

    return new Response(
      JSON.stringify({
        clientes: Array.from(clientesUnicos.values()),
        tareas: tareasCoincidentes,
        documentos: documentosCoincidentes
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'private, max-age=5, stale-while-revalidate=15'
        }
      }
    );
  } catch (error) {
    console.error('Error en el buscador global:', error);
    return new Response(JSON.stringify({ error: 'Internal Server Error' }), { status: 500 });
  }
};
