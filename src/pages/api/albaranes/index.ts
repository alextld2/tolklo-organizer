// src/pages/api/albaranes/index.ts
import { db, Albaran, LineaAlbaran, Factura, LineaFactura, RegistroActividad, eq, desc } from 'astro:db';
import type { APIRoute } from 'astro';
import { calcularTotalesDocumento, generarCodigoDocumento } from '$lib/fiscal-utils';
import { getConfiguracionFiscalWorkspace } from '$lib/db-utils';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  try {
    const url = new URL(request.url);
    const idParam = url.searchParams.get('id');

    if (idParam) {
      const idNum = Number(idParam);
      const rows = await db.select().from(Albaran).where(eq(Albaran.id, idNum));
      const alb = rows[0];
      if (!alb) {
        return new Response(JSON.stringify({ error: 'Albarán no encontrado' }), { status: 404 });
      }
      const lineas = await db
        .select()
        .from(LineaAlbaran)
        .where(eq(LineaAlbaran.albaranId, idNum))
        .orderBy(LineaAlbaran.orden);

      return new Response(JSON.stringify({ ok: true, albaran: { ...alb, lineas } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const workspaceId = url.searchParams.get('workspace') || 'produccion';

    const albaranes = workspaceId === 'facturacion'
      ? await db
        .select()
        .from(Albaran)
        .orderBy(desc(Albaran.id))
      : await db
        .select()
        .from(Albaran)
        .where(eq(Albaran.workspaceId, workspaceId))
        .orderBy(desc(Albaran.id));

    return new Response(JSON.stringify({ albaranes }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error: any) {
    console.error('Error al obtener albaranes:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
};

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const body = await request.json();
    const {
      workspaceId = 'produccion',
      serie = 'ALB26',
      cliente,
      clienteNif,
      clienteDireccion,
      fecha = new Date().toISOString().split('T')[0],
      estado = 'Pendiente',
      transportista,
      numeroSeguimiento,
      bultos = 1,
      personaContacto,
      notas,
      presupuestoIdVinculado,
      numParteTrabajoVinculado,
      lineas = []
    } = body;

    if (!cliente || String(cliente).trim() === '') {
      return new Response(JSON.stringify({ error: 'El nombre del cliente es obligatorio' }), { status: 400 });
    }

    let baseImponible = 0;
    lineas.forEach((l: any) => {
      const cant = Number(l.cantidad) || 0;
      const prec = Number(l.precioUnitario) || 0;
      baseImponible += cant * prec;
    });
    baseImponible = Math.round(baseImponible * 100) / 100;
    const total = Math.round(baseImponible * 1.21 * 100) / 100;

    let intentos = 0;
    const maxIntentos = 10;
    let nuevoAlbaran: any = null;
    let nuevoNumero = 1;
    let codigo = '';

    while (!nuevoAlbaran && intentos < maxIntentos) {
      intentos++;

      const existentes = await db
        .select({ numero: Albaran.numero })
        .from(Albaran)
        .where(eq(Albaran.serie, serie))
        .orderBy(desc(Albaran.numero))
        .limit(1);

      const ultimoNumero = existentes.length > 0 ? (existentes[0].numero || 0) : 0;
      nuevoNumero = ultimoNumero + 1;
      codigo = generarCodigoDocumento(serie, nuevoNumero);

      try {
        const resAlbaran = await db.insert(Albaran).values({
          workspaceId,
          serie,
          numero: nuevoNumero,
          codigo,
          cliente: cliente.trim(),
          clienteNif: clienteNif ? clienteNif.trim() : null,
          clienteDireccion: clienteDireccion ? clienteDireccion.trim() : null,
          fecha,
          estado,
          transportista: transportista || null,
          numeroSeguimiento: numeroSeguimiento || null,
          bultos: Number(bultos) || 1,
          personaContacto: personaContacto || null,
          notas: notas || null,
          presupuestoIdVinculado: presupuestoIdVinculado ? Number(presupuestoIdVinculado) : null,
          numParteTrabajoVinculado: numParteTrabajoVinculado || null,
          facturaIdVinculada: null,
          baseImponible,
          total
        }).returning();

        nuevoAlbaran = resAlbaran[0];
      } catch (insertErr: any) {
        const errorMsg = String(insertErr.message || insertErr);
        if (
          errorMsg.includes('UNIQUE') ||
          errorMsg.includes('constraint') ||
          insertErr.code === 'SQLITE_CONSTRAINT'
        ) {
          continue;
        }
        throw insertErr;
      }
    }

    if (!nuevoAlbaran) {
      throw new Error('No se pudo asignar un código de albarán único tras varios intentos concurrentes.');
    }

    const albaranId = nuevoAlbaran?.id;
    const opsPost: any[] = [];

    if (albaranId && Array.isArray(lineas)) {
      const filasLineas = lineas
        .filter((item: any) => item && item.descripcion)
        .map((item: any, idx: number) => {
          const cantidad = Number(item.cantidad) || 1;
          const precioUnitario = Number(item.precioUnitario) || 0;
          const totalLinea = Math.round(cantidad * precioUnitario * 100) / 100;
          return {
            albaranId,
            descripcion: item.descripcion.trim(),
            cantidad,
            precioUnitario,
            totalLinea,
            orden: idx + 1
          };
        });

      if (filasLineas.length > 0) {
        opsPost.push(db.insert(LineaAlbaran).values(filasLineas));
      }
    }

    const usuarioLogueado = locals.user?.name || locals.user?.email || 'Sistema';
    opsPost.push(
      db.insert(RegistroActividad).values({
        usuario: usuarioLogueado,
        workspaceId,
        tipo: 'create',
        accion: 'Crear Albarán',
        detalles: `Se emitió el albarán de entrega ${codigo} para "${cliente}".`
      })
    );

    await db.batch(opsPost as [any, ...any[]]);

    return new Response(JSON.stringify({
      success: true,
      albaran: nuevoAlbaran,
      codigo
    }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error: any) {
    console.error('Error al crear albarán:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  try {
    const body = await request.json();
    const { albaranId, nuevoEstado, accion } = body;

    if (!albaranId) {
      return new Response(JSON.stringify({ error: 'Falta el ID del albarán' }), { status: 400 });
    }

    const idNum = Number(albaranId);
    const rows = await db.select().from(Albaran).where(eq(Albaran.id, idNum));
    const albaran = rows[0];
    if (!albaran) {
      return new Response(JSON.stringify({ error: 'Albarán no encontrado' }), { status: 404 });
    }

    const usuarioLogueado = locals.user?.name || locals.user?.email || 'Sistema';

    // Conversión en 1 clic de Albarán -> Borrador de Factura
    if (accion === 'facturar') {
      if (albaran.facturaIdVinculada) {
        return new Response(JSON.stringify({ error: 'Este albarán ya ha sido facturado previamente.' }), { status: 400 });
      }

      const lineasAlb = await db
        .select()
        .from(LineaAlbaran)
        .where(eq(LineaAlbaran.albaranId, idNum))
        .orderBy(LineaAlbaran.orden);

      const configFiscal = await getConfiguracionFiscalWorkspace(albaran.workspaceId);
      const serieFactura = configFiscal?.serieFacturaDefecto || 'F26';
      const ivaDefecto = configFiscal?.ivaDefecto ?? 21;

      const lineasCalculo = lineasAlb.length > 0
        ? lineasAlb.map((l) => ({
          descripcion: l.descripcion,
          cantidad: l.cantidad || 1,
          precioUnitario: l.precioUnitario || 0,
          descuentoPorcentaje: 0,
          tipoIva: ivaDefecto
        }))
        : [{
          descripcion: `Entrega según Albarán ${albaran.codigo}`,
          cantidad: 1,
          precioUnitario: albaran.baseImponible || 0,
          descuentoPorcentaje: 0,
          tipoIva: ivaDefecto
        }];

      const totales = calcularTotalesDocumento(lineasCalculo, ivaDefecto, 0, 0);

      let intentos = 0;
      let nuevaFacturaRes: any = null;
      let numeroFacturaCompleto = '';

      while (!nuevaFacturaRes && intentos < 10) {
        intentos++;
        const existentes = await db
          .select({ numero: Factura.numero })
          .from(Factura)
          .where(eq(Factura.serie, serieFactura))
          .orderBy(desc(Factura.numero))
          .limit(1);

        const nuevoNumero = (existentes[0]?.numero || 0) + 1;
        numeroFacturaCompleto = generarCodigoDocumento(serieFactura, nuevoNumero);

        try {
          nuevaFacturaRes = await db.insert(Factura).values({
            workspaceId: albaran.workspaceId,
            serie: serieFactura,
            numero: nuevoNumero,
            numeroFacturaCompleto,
            tipoFactura: 'F1',
            cliente: albaran.cliente,
            clienteNif: albaran.clienteNif || 'PENDIENTE',
            clienteDireccion: albaran.clienteDireccion,
            fechaExpedicion: new Date().toISOString().split('T')[0],
            horaExpedicion: new Date().toTimeString().split(' ')[0],
            estado: 'Borrador',
            cuentaBancaria: configFiscal?.iban || null,
            baseImponible: totales.baseImponible,
            tipoIva: totales.tipoIva,
            cuotaIva: totales.cuotaIva,
            totalFactura: totales.total,
            notas: `Correspondiente a Albarán ${albaran.codigo}${albaran.notas ? ` · ${albaran.notas}` : ''}`,
            presupuestoIdVinculado: albaran.presupuestoIdVinculado,
            albaranIdVinculado: albaran.id,
            numParteTrabajoVinculado: albaran.numParteTrabajoVinculado,
            sistemaInformatico: 'Tolkio Organizer v1.0',
            verifactuEstado: 'Borrador',
            bloqueada: false
          }).returning();
        } catch (err: any) {
          if (String(err.message || '').includes('UNIQUE') || err.code === 'SQLITE_CONSTRAINT') {
            continue;
          }
          throw err;
        }
      }

      if (!nuevaFacturaRes) {
        throw new Error('No se pudo generar el correlativo de factura.');
      }

      const facturaId = nuevaFacturaRes[0].id;
      const filasLineasFac = lineasCalculo.map((l, idx) => ({
        facturaId,
        descripcion: l.descripcion,
        cantidad: l.cantidad,
        precioUnitario: l.precioUnitario,
        descuentoPorcentaje: 0,
        tipoIva: l.tipoIva,
        totalLinea: Math.round(l.cantidad * l.precioUnitario * 100) / 100,
        orden: idx + 1
      }));

      await db.batch([
        db.insert(LineaFactura).values(filasLineasFac),
        db.update(Albaran).set({ facturaIdVinculada: facturaId }).where(eq(Albaran.id, idNum)),
        db.insert(RegistroActividad).values({
          usuario: usuarioLogueado,
          workspaceId: albaran.workspaceId || 'produccion',
          tipo: 'create',
          accion: 'Facturar Albarán',
          detalles: `Albarán ${albaran.codigo} convertido en borrador de Factura ${numeroFacturaCompleto}.`
        })
      ]);

      return new Response(JSON.stringify({ ok: true, facturaId, numeroFacturaCompleto }), { status: 200 });
    }

    // Actualización de estado logístico
    if (nuevoEstado) {
      await db.batch([
        db.update(Albaran).set({ estado: nuevoEstado }).where(eq(Albaran.id, idNum)),
        db.insert(RegistroActividad).values({
          usuario: usuarioLogueado,
          workspaceId: albaran.workspaceId || 'produccion',
          tipo: 'update',
          accion: 'Estado de Albarán',
          detalles: `El albarán ${albaran.codigo} pasó a estado "${nuevoEstado}".`
        })
      ]);

      return new Response(JSON.stringify({ ok: true, nuevoEstado }), { status: 200 });
    }

    return new Response(JSON.stringify({ error: 'Acción no especificada' }), { status: 400 });
  } catch (error: any) {
    console.error('Error en PATCH de albarán:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  try {
    const url = new URL(request.url);
    const idParam = url.searchParams.get('id');
    if (!idParam) {
      return new Response(JSON.stringify({ error: 'Falta el ID del albarán' }), { status: 400 });
    }

    const idNum = Number(idParam);
    const rows = await db.select().from(Albaran).where(eq(Albaran.id, idNum));
    const albaran = rows[0];
    if (!albaran) {
      return new Response(JSON.stringify({ error: 'Albarán no encontrado' }), { status: 404 });
    }

    if (albaran.facturaIdVinculada) {
      return new Response(JSON.stringify({ error: 'No se puede eliminar un albarán que ya tiene factura vinculada.' }), { status: 400 });
    }

    const usuarioLogueado = locals.user?.name || locals.user?.email || 'Sistema';

    await db.batch([
      db.delete(LineaAlbaran).where(eq(LineaAlbaran.albaranId, idNum)),
      db.delete(Albaran).where(eq(Albaran.id, idNum)),
      db.insert(RegistroActividad).values({
        usuario: usuarioLogueado,
        workspaceId: albaran.workspaceId || 'produccion',
        tipo: 'delete',
        accion: 'Eliminar Albarán',
        detalles: `Se eliminó el albarán ${albaran.codigo} (${albaran.cliente}).`
      })
    ]);

    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  } catch (error: any) {
    console.error('Error al eliminar albarán:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
};
