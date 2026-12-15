// src/pages/api/facturas/index.ts
import { db, Factura, LineaFactura, Albaran, RegistroActividad, eq, desc } from 'astro:db';
import type { APIRoute } from 'astro';
import {
  calcularTotalesDocumento,
  generarCodigoDocumento
} from '$lib/fiscal-utils';
import {
  calcularHuellaVerifactu,
  generarQrPayloadVerifactu
} from '$lib/verifactu-server';
import { getConfiguracionFiscalWorkspace } from '$lib/db-utils';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  try {
    const url = new URL(request.url);
    const idParam = url.searchParams.get('id');

    if (idParam) {
      const idNum = Number(idParam);
      const rows = await db.select().from(Factura).where(eq(Factura.id, idNum));
      const fac = rows[0];
      if (!fac) {
        return new Response(JSON.stringify({ error: 'Factura no encontrada' }), { status: 404 });
      }
      const lineas = await db
        .select()
        .from(LineaFactura)
        .where(eq(LineaFactura.facturaId, idNum))
        .orderBy(LineaFactura.orden);

      return new Response(JSON.stringify({ ok: true, factura: { ...fac, lineas } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const workspaceId = url.searchParams.get('workspace') || 'produccion';

    const facturas = workspaceId === 'facturacion'
      ? await db
        .select()
        .from(Factura)
        .orderBy(desc(Factura.id))
      : await db
        .select()
        .from(Factura)
        .where(eq(Factura.workspaceId, workspaceId))
        .orderBy(desc(Factura.id));

    return new Response(JSON.stringify({ facturas }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error: any) {
    console.error('Error al obtener facturas:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
};

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const body = await request.json();
    const {
      workspaceId = 'produccion',
      serie = 'F26',
      tipoFactura = 'F1',
      cliente,
      clienteNif,
      clienteDireccion,
      clienteCodigoPostal,
      clienteCiudad,
      clienteProvincia,
      clientePais = 'ES',
      clienteEmail,
      fechaExpedicion = new Date().toISOString().split('T')[0],
      horaExpedicion = new Date().toTimeString().split(' ')[0],
      fechaVencimiento,
      formaPago = 'Transferencia bancaria',
      cuentaBancaria,
      notas,
      presupuestoIdVinculado,
      albaranIdVinculado,
      numParteTrabajoVinculado,
      lineas = [],
      tipoIvaDefecto = 21,
      tipoRetencionIrpf = 0,
      tipoRecargoEquivalencia = 0,
      emitirDirectamente = false
    } = body;

    if (!cliente || String(cliente).trim() === '') {
      return new Response(JSON.stringify({ error: 'El nombre del cliente es obligatorio' }), { status: 400 });
    }
    if (!clienteNif || String(clienteNif).trim() === '') {
      return new Response(JSON.stringify({ error: 'El NIF/CIF del cliente es obligatorio según normativa fiscal' }), { status: 400 });
    }

    const totales = calcularTotalesDocumento(lineas, tipoIvaDefecto, tipoRetencionIrpf, tipoRecargoEquivalencia);
    const configFiscal = await getConfiguracionFiscalWorkspace(workspaceId);
    const emisorNif = configFiscal?.nif || 'B18928374';

    let intentos = 0;
    const maxIntentos = 10;
    let nuevaFactura: any = null;
    let nuevoNumero = 1;
    let numeroFacturaCompleto = '';

    while (!nuevaFactura && intentos < maxIntentos) {
      intentos++;

      const existentes = await db
        .select()
        .from(Factura)
        .where(eq(Factura.serie, serie))
        .orderBy(desc(Factura.numero));

      const ultimoNumero = existentes.length > 0 ? (existentes[0].numero || 0) : 0;
      nuevoNumero = ultimoNumero + 1;
      numeroFacturaCompleto = generarCodigoDocumento(serie, nuevoNumero);

      let huellaHash: string | null = null;
      let huellaHashAnterior: string | null = null;
      let primerRegistro = false;
      let qrPayload: string | null = null;
      let verifactuEstado = 'Borrador';
      let bloqueada = false;

      if (emitirDirectamente) {
        const facturasEmitidasPrevias = existentes.filter(f => f.bloqueada && f.huellaHash);
        if (facturasEmitidasPrevias.length === 0) {
          primerRegistro = true;
          huellaHashAnterior = null;
        } else {
          primerRegistro = false;
          huellaHashAnterior = facturasEmitidasPrevias[0].huellaHash;
        }

        huellaHash = calcularHuellaVerifactu({
          emisorNif,
          numeroFacturaCompleto,
          fechaExpedicion,
          horaExpedicion,
          tipoFactura,
          cuotaIva: totales.cuotaIva,
          totalFactura: totales.total,
          huellaHashAnterior
        });

        qrPayload = generarQrPayloadVerifactu({
          emisorNif,
          numeroFacturaCompleto,
          fechaExpedicion,
          totalFactura: totales.total,
          huellaHash
        });

        verifactuEstado = 'Sellada_ConHuella';
        bloqueada = true;
      }

      try {
        const resFactura = await db.insert(Factura).values({
          workspaceId,
          serie,
          numero: nuevoNumero,
          numeroFacturaCompleto,
          tipoFactura,
          cliente: cliente.trim(),
          clienteNif: clienteNif.trim().toUpperCase(),
          clienteDireccion: clienteDireccion || null,
          clienteCodigoPostal: clienteCodigoPostal || null,
          clienteCiudad: clienteCiudad || null,
          clienteProvincia: clienteProvincia || null,
          clientePais: clientePais || 'ES',
          clienteEmail: clienteEmail || null,
          fechaExpedicion,
          horaExpedicion,
          fechaVencimiento: fechaVencimiento || null,
          formaPago,
          cuentaBancaria: cuentaBancaria || configFiscal?.iban || null,
          estado: emitirDirectamente ? 'Emitida' : 'Borrador',
          baseImponible: totales.baseImponible,
          tipoIva: totales.tipoIva,
          cuotaIva: totales.cuotaIva,
          tipoRecargoEquivalencia: totales.tipoRecargoEquivalencia,
          cuotaRecargoEquivalencia: totales.cuotaRecargoEquivalencia,
          tipoRetencionIrpf: totales.tipoRetencionIrpf,
          cuotaRetencionIrpf: totales.cuotaRetencionIrpf,
          totalFactura: totales.total,
          notas: notas || null,
          presupuestoIdVinculado: presupuestoIdVinculado ? Number(presupuestoIdVinculado) : null,
          albaranIdVinculado: albaranIdVinculado ? Number(albaranIdVinculado) : null,
          numParteTrabajoVinculado: numParteTrabajoVinculado || null,
          huellaHash,
          huellaHashAnterior,
          primerRegistro,
          sistemaInformatico: 'Tolkio Organizer v1.0',
          verifactuEstado,
          qrPayload,
          bloqueada
        }).returning();

        nuevaFactura = resFactura[0];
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

    if (!nuevaFactura) {
      throw new Error('No se pudo asignar un número de factura único tras varios intentos concurrentes.');
    }

    const facturaId = nuevaFactura?.id;
    const opsPost: any[] = [];

    if (facturaId && Array.isArray(lineas)) {
      const filasLineas = lineas
        .filter((item: any) => item && item.descripcion)
        .map((item: any, idx: number) => {
          const cantidad = Number(item.cantidad) || 1;
          const precioUnitario = Number(item.precioUnitario) || 0;
          const desc = Number(item.descuentoPorcentaje) || 0;
          const totalLinea = Math.round((cantidad * precioUnitario * (1 - desc / 100)) * 100) / 100;
          return {
            facturaId,
            descripcion: item.descripcion.trim(),
            cantidad,
            precioUnitario,
            descuentoPorcentaje: desc,
            tipoIva: item.tipoIva || totales.tipoIva,
            totalLinea,
            orden: idx + 1
          };
        });

      if (filasLineas.length > 0) {
        opsPost.push(db.insert(LineaFactura).values(filasLineas));
      }
    }

    if (albaranIdVinculado && facturaId) {
      opsPost.push(
        db.update(Albaran)
          .set({ facturaIdVinculada: facturaId })
          .where(eq(Albaran.id, Number(albaranIdVinculado)))
      );
    }

    const usuarioLogueado = locals.user?.name || locals.user?.email || 'Sistema';
    opsPost.push(
      db.insert(RegistroActividad).values({
        usuario: usuarioLogueado,
        workspaceId,
        tipo: 'create',
        accion: emitirDirectamente ? 'Emitir Factura Veri*factu' : 'Crear Borrador Factura',
        detalles: `Factura ${numeroFacturaCompleto} (${cliente}) por ${totales.total.toFixed(2)} €.`
      })
    );

    await db.batch(opsPost as [any, ...any[]]);

    return new Response(JSON.stringify({
      success: true,
      factura: nuevaFactura,
      numeroFacturaCompleto
    }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error: any) {
    console.error('Error al crear factura:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  try {
    const body = await request.json();
    const { facturaId, nuevoEstado } = body;

    if (!facturaId || !nuevoEstado) {
      return new Response(JSON.stringify({ error: 'Faltan parámetros (facturaId, nuevoEstado)' }), { status: 400 });
    }

    const estadosCobroPermitidos = ['Emitida', 'Cobrada'];
    if (!estadosCobroPermitidos.includes(nuevoEstado)) {
      return new Response(JSON.stringify({ error: 'Estado de gestión de cobro no permitido' }), { status: 400 });
    }

    const rows = await db.select().from(Factura).where(eq(Factura.id, Number(facturaId)));
    const factura = rows[0];
    if (!factura) {
      return new Response(JSON.stringify({ error: 'Factura no encontrada' }), { status: 404 });
    }

    const usuarioLogueado = locals.user?.name || locals.user?.email || 'Sistema';

    await db.batch([
      db.update(Factura)
        .set({ estado: nuevoEstado })
        .where(eq(Factura.id, factura.id)),
      db.insert(RegistroActividad).values({
        usuario: usuarioLogueado,
        workspaceId: factura.workspaceId || 'produccion',
        tipo: 'update',
        accion: nuevoEstado === 'Cobrada' ? 'Registrar Cobro Factura' : 'Reabrir Cobro Factura',
        detalles: `Factura ${factura.numeroFacturaCompleto} marcada como "${nuevoEstado}".`
      })
    ]);

    return new Response(JSON.stringify({ ok: true, nuevoEstado }), { status: 200 });
  } catch (error: any) {
    console.error('Error al actualizar estado de cobro de factura:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  try {
    const url = new URL(request.url);
    const idParam = url.searchParams.get('id');
    if (!idParam) {
      return new Response(JSON.stringify({ error: 'Falta el ID de la factura' }), { status: 400 });
    }

    const idNum = Number(idParam);
    const rows = await db.select().from(Factura).where(eq(Factura.id, idNum));
    const factura = rows[0];
    if (!factura) {
      return new Response(JSON.stringify({ error: 'Factura no encontrada' }), { status: 404 });
    }

    if (factura.bloqueada) {
      return new Response(JSON.stringify({
        error: 'Las facturas emitidas y selladas con Veri*factu son inalterables por ley y no pueden eliminarse.'
      }), { status: 403 });
    }

    const usuarioLogueado = locals.user?.name || locals.user?.email || 'Sistema';

    await db.batch([
      db.delete(LineaFactura).where(eq(LineaFactura.facturaId, idNum)),
      db.delete(Factura).where(eq(Factura.id, idNum)),
      db.insert(RegistroActividad).values({
        usuario: usuarioLogueado,
        workspaceId: factura.workspaceId || 'produccion',
        tipo: 'delete',
        accion: 'Eliminar Borrador Factura',
        detalles: `Se eliminó el borrador provisional ${factura.numeroFacturaCompleto} (${factura.cliente}).`
      })
    ]);

    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  } catch (error: any) {
    console.error('Error al eliminar borrador de factura:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
};
