
let clienteActual = null;
let prestamosCliente = [];
let prestamoSeleccionado = null; // { Cabecera, Pagos }
let idPrestamoActivo = 0;

$(function () {
    inicializarSelect2ClientePago();

    $('#cboBuscarCliente').on('select2:select', function (e) {
        const data = e.params.data.dataCompleta;
        if (data && data.IdCliente) {
            clienteActual = data;
            idPrestamoActivo = 0;
            prestamoSeleccionado = null;
            cargarHistorialCliente(data.IdCliente);
        }
    });

    $('#cboBuscarCliente').on('select2:clear', function () {
        reiniciarVistaPagos();
    });

    $('#chkSoloPendientes').on('change', function () {
        renderizarListaPrestamosCliente();
    });

    // Seleccionar un préstamo de la lista izquierda
    $('#listaPrestamosCliente').on('click', '.item-prestamo', function () {
        const idPrestamo = parseInt($(this).data('id'), 10) || 0;
        if (idPrestamo > 0) {
            seleccionarPrestamo(idPrestamo);
        }
    });

    // Cálculo en vivo del saldo restante
    $('#txtMontoPagado').on('input', function () {
        const filtrado = $(this).val().replace(/[^0-9.,]/g, '');
        if ($(this).val() !== filtrado) {
            $(this).val(filtrado);
        }
        recalcularSaldoAbono();
    });

    // Botón rápido "Saldar todo"
    $('#btnSaldarTodo').on('click', function () {
        if (!prestamoSeleccionado || !prestamoSeleccionado.Cabecera) return;
        const saldo = Number(prestamoSeleccionado.Cabecera.SaldoPendiente) || 0;
        if (saldo > 0) {
            $('#txtMontoPagado').val(saldo.toFixed(2));
            recalcularSaldoAbono();
            $('#txtMontoPagado').trigger('focus');
        }
    });

    $('#btnLimpiarAbono').on('click', function () {
        limpiarFormularioAbono();
    });

    $('#frmPagoPrestamo').on('submit', function (e) {
        e.preventDefault();
        registrarAbono();
    });

    // Reimprimir ticket desde historial de abonos
    $('#tbodyHistorialAbonos').on('click', '.btn-ticket-abono', function () {
        const idPago = parseInt($(this).data('idpago'), 10) || 0;
        if (idPrestamoActivo > 0 && idPago > 0) {
            imprimirTicketPagoPrestamo(idPrestamoActivo, idPago);
        }
    });

    // Anular abono (solo Administrador)
    $('#tbodyHistorialAbonos').on('click', '.btn-anular-abono', function () {
        const idPago = parseInt($(this).data('idpago'), 10) || 0;
        if (idPago > 0 && prestamoSeleccionado && Array.isArray(prestamoSeleccionado.Pagos)) {
            const pago = prestamoSeleccionado.Pagos.find(p => Number(p.IdPagoPrestamo) === idPago);
            if (pago) {
                anularAbono(pago);
            }
        }
    });
});

function inicializarSelect2ClientePago() {
    $('#cboBuscarCliente').empty().select2({
        placeholder: 'Buscar cliente por CI, nombre o apellido...',
        allowClear: true,
        width: '100%',
        language: 'es',
        minimumInputLength: 2,
        ajax: {
            url: '/Clientes/Filtrar',
            type: 'GET',
            dataType: 'json',
            delay: 300,
            cache: false,
            data: function (params) {
                return { busqueda: params.term || '' };
            },
            processResults: function (resp) {
                if (!resp || !resp.Estado || !Array.isArray(resp.Data)) {
                    return { results: [] };
                }

                return {
                    results: resp.Data.map(c => ({
                        id: c.IdCliente,
                        text: `${c.Apellidos} ${c.Nombres} (CI: ${c.NroCi})`,
                        dataCompleta: c
                    }))
                };
            },
            error: function (xhr) {
                if (xhr.status === 401) {
                    manejarSesionExpirada();
                }
            }
        }
    });
}

function reiniciarVistaPagos() {
    clienteActual = null;
    prestamosCliente = [];
    prestamoSeleccionado = null;
    idPrestamoActivo = 0;

    $('#divResumenCliente').addClass('d-none');
    $('#divResumenVacio').removeClass('d-none');

    $('#listaPrestamosCliente').html(`
        <div class="text-center text-body-secondary py-5 small">
            <i class="fas fa-user-search fa-2x mb-2 opacity-50 d-block"></i>
            Busque un cliente en la parte superior para listar sus préstamos.
        </div>`);

    $('#panelDetallePago').addClass('d-none');
    $('#cardPlaceholderPago').removeClass('d-none');
}

function obtenerBadgeEstado(idEstadoPago, estadoTexto) {
    const texto = escaparHtml(estadoTexto || 'Pendiente');
    switch (Number(idEstadoPago)) {
        case 3:
            return { clase: 'text-bg-success', icono: 'fa-check-circle', texto };
        case 2:
            return { clase: 'text-bg-info', icono: 'fa-adjust', texto };
        default:
            return { clase: 'text-bg-warning', icono: 'fa-hourglass-half', texto };
    }
}

async function cargarHistorialCliente(idCliente, mantenerSeleccion = false) {
    const $cardLista = $('#cardPrestamosCliente');
    $cardLista.LoadingOverlay('show');

    try {
        const response = await fetch(`/Prestamos/HistorialPorCliente?idCliente=${encodeURIComponent(idCliente)}`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        if (!resp || !resp.Estado || !resp.Data) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No fue posible consultar los préstamos del cliente.'
            });
            return;
        }

        const r = resp.Data.Resumen || {};
        prestamosCliente = Array.isArray(resp.Data.Prestamos) ? resp.Data.Prestamos : [];

        // Actualizar resumen superior del cliente
        $('#lblResumenNombre').text(r.ClienteNombreCompleto || '--');
        $('#lblResumenCi').text(r.NroCi || '--');
        $('#lblResumenCelular').html(
            r.Celular ? `<i class="fas fa-mobile-alt me-1"></i>${escaparHtml(r.Celular)}` : ''
        );

        actualizarResumenActivoCliente();

        // $('#lblResumenActivos').text(r.PrestamosActivos || 0);
        // $('#lblResumenTotal').text(`Bs ${formatearBs(r.TotalGeneral || 0)}`);
        // $('#lblResumenAbonado').text(`Bs ${formatearBs(r.TotalAbonado || 0)}`);
        // $('#lblResumenSaldo').text(`Bs ${formatearBs(r.SaldoPendienteTotal || 0)}`);

        $('#divResumenVacio').addClass('d-none');
        $('#divResumenCliente').removeClass('d-none');

        if (!mantenerSeleccion) {
            $('#panelDetallePago').addClass('d-none');
            $('#cardPlaceholderPago').removeClass('d-none');
            idPrestamoActivo = 0;
            prestamoSeleccionado = null;
        }

        renderizarListaPrestamosCliente();

        // Si es primera carga y el cliente tiene exactamente 1 préstamo con saldo pendiente, seleccionarlo directo
        if (!mantenerSeleccion) {
            const conSaldo = prestamosCliente.filter(p => Number(p.SaldoPendiente) > 0);
            if (conSaldo.length === 1) {
                await seleccionarPrestamo(conSaldo[0].IdPrestamo);
            }
        }
    } catch (err) {
        console.error('Error al cargar historial del cliente:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al consultar los préstamos del cliente.' });
    } finally {
        $cardLista.LoadingOverlay('hide');
    }
}

function actualizarResumenActivoCliente() {
    const activos = prestamosCliente.filter(p => Number(p.SaldoPendiente) > 0);

    let totalActivo = 0;
    let abonadoActivo = 0;
    let saldoActivo = 0;

    activos.forEach(p => {
        totalActivo += Number(p.MontoTotal) || 0;
        abonadoActivo += Number(p.TotalAbonado) || 0;
        saldoActivo += Number(p.SaldoPendiente) || 0;
    });

    $('#lblResumenActivos').text(activos.length);
    $('#lblResumenTotal').text(`Bs ${formatearBs(totalActivo)}`);
    $('#lblResumenAbonado').text(`Bs ${formatearBs(abonadoActivo)}`);
    $('#lblResumenSaldo').text(`Bs ${formatearBs(saldoActivo)}`);
}

function renderizarListaPrestamosCliente() {
    const $contenedor = $('#listaPrestamosCliente');
    const soloPendientes = $('#chkSoloPendientes').is(':checked');

    const lista = soloPendientes
        ? prestamosCliente.filter(p => Number(p.SaldoPendiente) > 0)
        : prestamosCliente;

    if (!prestamosCliente.length) {
        $contenedor.html(`
            <div class="text-center text-body-secondary py-5 small">
                <i class="fas fa-folder-open fa-2x mb-2 opacity-50 d-block"></i>
                Este cliente no tiene préstamos registrados.
            </div>`);
        return;
    }

    if (!lista.length) {
        $contenedor.html(`
            <div class="text-center text-body-secondary py-4 small">
                <i class="fas fa-check-circle text-success fa-2x mb-2 d-block"></i>
                Este cliente no tiene préstamos con saldo pendiente.<br>
                Desactive <strong>"Solo con saldo"</strong> para consultar préstamos ya pagados.
            </div>`);
        return;
    }

    const html = lista.map(p => {
        const badge = obtenerBadgeEstado(p.IdEstadoPago, p.EstadoPago);
        const esActivo = Number(p.IdPrestamo) === Number(idPrestamoActivo);
        const saldo = Number(p.SaldoPendiente) || 0;
        const vencidoHtml = p.EstaVencido
            ? '<span class="badge rounded-pill text-bg-danger ms-1"><i class="fas fa-clock me-1"></i>Vencido</span>'
            : '';

        return `
            <div class="border rounded-3 p-3 item-prestamo ${esActivo ? 'activo bg-primary-subtle' : ''}" data-id="${p.IdPrestamo}">
                <div class="d-flex align-items-center justify-content-between gap-2 mb-1">
                    <span class="fw-bold text-primary font-monospace">${escaparHtml(p.CodigoPrestamo)}</span>
                    <div class="text-nowrap">
                        <span class="badge rounded-pill ${badge.clase}" style="font-size: 0.72rem;">
                            <i class="fas ${badge.icono} me-1"></i>${badge.texto}
                        </span>
                        ${vencidoHtml}
                    </div>
                </div>

                <div class="d-flex justify-content-between small text-body-secondary mb-2">
                    <span><i class="far fa-calendar-alt me-1"></i>${escaparHtml(p.FechaPrestamoLocal || '--')}</span>
                    <span class="${p.EstaVencido ? 'text-danger fw-semibold' : ''}">
                        Límite: ${escaparHtml(p.FechaCancelacionStr || '--')}
                    </span>
                </div>

                <div class="d-flex justify-content-between align-items-center pt-2 border-top small">
                    <div>
                        <span class="text-body-secondary">Total:</span>
                        <strong>Bs ${formatearBs(p.MontoTotal)}</strong>
                        <span class="text-body-secondary ms-2">Abonos:</span>
                        <strong>${p.CantidadPagos || 0}</strong>
                    </div>
                    <div class="text-end">
                        <span class="fw-bold ${saldo > 0 ? 'text-danger' : 'text-success'}">
                            Saldo: Bs ${formatearBs(saldo)}
                        </span>
                    </div>
                </div>
            </div>`;
    }).join('');

    $contenedor.html(html);
}

async function seleccionarPrestamo(idPrestamo) {
    idPrestamoActivo = idPrestamo;

    // Resaltar visualmente la tarjeta seleccionada
    $('#listaPrestamosCliente .item-prestamo').removeClass('activo bg-primary-subtle');
    $(`#listaPrestamosCliente .item-prestamo[data-id="${idPrestamo}"]`).addClass('activo bg-primary-subtle');

    const $panel = $('#panelDetallePago');
    $('#cardPlaceholderPago').addClass('d-none');
    $panel.removeClass('d-none');
    $('#cardFormPago').LoadingOverlay('show');

    try {
        const response = await fetch(`/Prestamos/ObtenerCompleto?idPrestamo=${encodeURIComponent(idPrestamo)}`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        if (!resp || !resp.Estado || !resp.Data || !resp.Data.Cabecera) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No se pudo cargar el detalle del préstamo.'
            });
            return;
        }

        prestamoSeleccionado = resp.Data;
        renderizarDetallePrestamoSeleccionado();
    } catch (err) {
        console.error('Error al seleccionar préstamo:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar el préstamo.' });
    } finally {
        $('#cardFormPago').LoadingOverlay('hide');
    }
}

function renderizarDetallePrestamoSeleccionado() {
    const cab = prestamoSeleccionado.Cabecera;
    const pagos = Array.isArray(prestamoSeleccionado.Pagos) ? prestamoSeleccionado.Pagos : [];
    const saldo = Number(cab.SaldoPendiente) || 0;

    $('#lblPagoCodigo').text(cab.CodigoPrestamo || '--');
    $('#lblPagoFechaEmision').text(cab.FechaPrestamoLocal || '--');
    $('#lblPagoFechaLimite').text(cab.FechaCancelacionStr || '--');

    const badge = obtenerBadgeEstado(cab.IdEstadoPago, cab.EstadoPago);
    $('#badgePagoEstado')
        .removeClass('text-bg-warning text-bg-info text-bg-success text-bg-secondary')
        .addClass(badge.clase)
        .html(`<i class="fas ${badge.icono} me-1"></i>${badge.texto}`);

    if (cab.EstaVencido) {
        $('#badgePagoVencido').removeClass('d-none');
    } else {
        $('#badgePagoVencido').addClass('d-none');
    }

    $('#lblSaldoActual')
        .text(`Bs ${formatearBs(saldo)}`)
        .removeClass('text-danger text-success')
        .addClass(saldo > 0 ? 'text-danger' : 'text-success');

    $('#lblPagoMontoTotal').text(`Bs ${formatearBs(cab.MontoTotal)}`);
    $('#lblPagoTotalAbonado').text(`Bs ${formatearBs(cab.TotalAbonado)}`);

    const garantia = (cab.Garantia || '').trim() || 'Sin garantía';
    $('#lblPagoGarantia').text(garantia).attr('title', garantia);

    // Mostrar formulario solo si aún existe saldo pendiente
    if (saldo <= 0) {
        $('#frmPagoPrestamo').addClass('d-none');
        $('#alertaPrestamoPagado').removeClass('d-none').addClass('d-flex');
    } else {
        $('#alertaPrestamoPagado').addClass('d-none').removeClass('d-flex');
        $('#frmPagoPrestamo').removeClass('d-none');
        limpiarFormularioAbono();
        setTimeout(() => $('#txtMontoPagado').trigger('focus'), 100);
    }

    renderizarTablaAbonos(pagos);
}

function limpiarFormularioAbono() {
    const saldo = prestamoSeleccionado?.Cabecera ? Number(prestamoSeleccionado.Cabecera.SaldoPendiente) || 0 : 0;

    $('#txtMontoPagado').val('');
    $('#txtObservacionPago').val('');
    $('#rbAbonoEfectivo').prop('checked', true);
    $('#txtNuevoSaldo')
        .val(formatearBs(saldo))
        .removeClass('text-success text-danger');
    $('#lblPreviewSaldo')
        .removeClass('text-danger text-success fw-semibold')
        .addClass('text-body-secondary')
        .text('Ingrese el monto que abona el cliente para calcular el saldo restante.');
}

function recalcularSaldoAbono() {
    if (!prestamoSeleccionado || !prestamoSeleccionado.Cabecera) {
        return { valido: false, monto: 0, nuevoSaldo: 0 };
    }

    const saldoActual = Math.round((Number(prestamoSeleccionado.Cabecera.SaldoPendiente) || 0) * 100) / 100;
    const raw = $('#txtMontoPagado').val().trim();
    const $txtNuevoSaldo = $('#txtNuevoSaldo');
    const $preview = $('#lblPreviewSaldo');

    if (!raw) {
        $txtNuevoSaldo.val(formatearBs(saldoActual)).removeClass('text-success text-danger');
        $preview
            .removeClass('text-danger text-success fw-semibold')
            .addClass('text-body-secondary')
            .text('Ingrese el monto que abona el cliente para calcular el saldo restante.');
        return { valido: false, monto: 0, nuevoSaldo: saldoActual };
    }

    const valid = parsearMontoDecimal(raw, 2);
    if (!valid.valido || valid.valor <= 0) {
        $txtNuevoSaldo.val(formatearBs(saldoActual)).removeClass('text-success').addClass('text-danger');
        $preview
            .removeClass('text-body-secondary text-success')
            .addClass('text-danger fw-semibold')
            .html(`<i class="fas fa-exclamation-triangle me-1"></i>${escaparHtml(valid.mensaje || 'El monto debe ser mayor a 0.')}`);
        return { valido: false, monto: 0, nuevoSaldo: saldoActual };
    }

    const monto = Math.round(valid.valor * 100) / 100;
    if (monto > saldoActual) {
        $txtNuevoSaldo.val('Excede saldo').removeClass('text-success').addClass('text-danger');
        $preview
            .removeClass('text-body-secondary text-success')
            .addClass('text-danger fw-semibold')
            .html(`<i class="fas fa-exclamation-triangle me-1"></i>El abono supera el saldo pendiente actual (Bs ${formatearBs(saldoActual)}).`);
        return { valido: false, monto, nuevoSaldo: saldoActual };
    }

    const nuevoSaldo = Math.round((saldoActual - monto) * 100) / 100;
    $txtNuevoSaldo
        .val(formatearBs(nuevoSaldo))
        .removeClass('text-danger text-success')
        .addClass(nuevoSaldo === 0 ? 'text-success' : '');

    if (nuevoSaldo === 0) {
        $preview
            .removeClass('text-danger text-body-secondary')
            .addClass('text-success fw-semibold')
            .html('<i class="fas fa-check-double me-1"></i>Con este pago el préstamo quedará <strong>cancelado en su totalidad</strong>.');
    } else {
        $preview
            .removeClass('text-danger text-body-secondary')
            .addClass('text-success fw-semibold')
            .html(`<i class="fas fa-check-circle me-1"></i>Abono parcial: quedará un saldo pendiente de <strong>Bs ${formatearBs(nuevoSaldo)}</strong>.`);
    }

    return { valido: true, monto, nuevoSaldo };
}

function renderizarTablaAbonos(pagos) {
    const $tbody = $('#tbodyHistorialAbonos');
    const activos = pagos.filter(p => p.Activo !== false).length;
    const esAdmin = typeof ES_ADMIN !== 'undefined' && ES_ADMIN;

    $('#lblCantidadAbonos').text(`${activos} ${activos === 1 ? 'abono' : 'abonos'}`);

    if (!pagos.length) {
        $tbody.html(`
            <tr>
                <td colspan="6" class="text-center text-body-secondary py-3">
                    No existen abonos registrados para este préstamo.
                </td>
            </tr>`);
        return;
    }

    const filas = pagos.map(p => {
        const esQr = (p.TipoPago || '').toUpperCase() === 'QR';
        const badgePago = esQr
            ? '<span class="badge rounded-pill text-bg-primary bg-opacity-75"><i class="fas fa-qrcode me-1"></i>QR</span>'
            : '<span class="badge rounded-pill text-bg-success bg-opacity-75"><i class="fas fa-money-bill-wave me-1"></i>Efectivo</span>';

        const esActivo = p.Activo !== false;
        const badgeEstado = esActivo
            ? '<span class="badge rounded-pill text-bg-success">Válido</span>'
            : '<span class="badge rounded-pill text-bg-danger">Anulado</span>';

        const claseMonto = esActivo ? 'fw-bold text-success' : 'text-decoration-line-through text-body-secondary';
        const obs = (p.Observacion || '').trim();
        const obsHtml = obs ? `<div class="small text-body-secondary">${escaparHtml(obs)}</div>` : '';

        const btnTicket = `
            <button type="button" class="btn btn-outline-primary btn-circle btn-circle-sm btn-ticket-abono"
                    data-idpago="${p.IdPagoPrestamo}" title="Imprimir ticket de abono (80mm)">
                <i class="fas fa-print"></i>
            </button>`;

        const btnAnular = (esAdmin && esActivo)
            ? `<button type="button" class="btn btn-outline-danger btn-circle btn-circle-sm btn-anular-abono"
                       data-idpago="${p.IdPagoPrestamo}" title="Anular abono">
                   <i class="fas fa-ban"></i>
               </button>`
            : '';

        return `
            <tr class="${esActivo ? '' : 'opacity-75'}">
                <td class="text-nowrap">${escaparHtml(p.FechaPagoLocal || '--')}</td>
                <td class="text-nowrap">${badgePago}</td>
                <td class="text-nowrap ${claseMonto}">Bs ${formatearBs(p.MontoPagado)}</td>
                <td>
                    <div class="fw-semibold">${escaparHtml(p.Usuario || '--')}</div>
                    ${obsHtml}
                </td>
                <td class="text-center text-nowrap">${badgeEstado}</td>
                <td class="text-center text-nowrap">
                    <div class="d-inline-flex align-items-center gap-1">
                        ${btnTicket}
                        ${btnAnular}
                    </div>
                </td>
            </tr>`;
    }).join('');

    $tbody.html(filas);
}

async function registrarAbono() {
    if (!prestamoSeleccionado || !prestamoSeleccionado.Cabecera) {
        Toast.fire({ icon: 'warning', title: 'Debe seleccionar un préstamo primero.' });
        return;
    }

    const calculo = recalcularSaldoAbono();
    if (!calculo.valido || calculo.monto <= 0) {
        Toast.fire({ icon: 'warning', title: 'Ingrese un monto de abono válido que no supere el saldo pendiente.' });
        $('#txtMontoPagado').trigger('focus');
        return;
    }

    const cab = prestamoSeleccionado.Cabecera;
    const tipoPago = $('input[name="rbTipoPagoAbono"]:checked').val() || 'Efectivo';
    const observacion = $('#txtObservacionPago').val().trim();

    const confirmacion = await Swal.fire({
        title: `¿Confirmar abono al préstamo ${cab.CodigoPrestamo}?`,
        html: `
            <div class="text-start small border rounded-3 p-3">
                <div><strong>Cliente:</strong> ${escaparHtml(cab.ClienteNombre)} (CI: ${escaparHtml(cab.ClienteCi)})</div>
                <div><strong>Saldo actual:</strong> Bs ${formatearBs(cab.SaldoPendiente)}</div>
                <div><strong>Medio de pago:</strong> ${escaparHtml(tipoPago)}</div>
                <hr class="my-2" />
                <div class="fs-6 text-success"><strong>Monto a abonar: Bs ${formatearBs(calculo.monto)}</strong></div>
                <div class="mt-1"><strong>Nuevo saldo pendiente:</strong>
                    <span class="${calculo.nuevoSaldo === 0 ? 'text-success fw-bold' : 'text-danger fw-bold'}">
                        Bs ${formatearBs(calculo.nuevoSaldo)}
                    </span>
                </div>
            </div>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#198754',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, registrar abono',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const $btn = $('#btnRegistrarAbono');
    const $card = $('#cardFormPago');

    $btn.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Prestamos/RegistrarPago', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                IdPrestamo: cab.IdPrestamo,
                MontoPagado: calculo.monto,
                TipoPago: tipoPago,
                Observacion: observacion || null
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        if (!resp || !resp.Estado) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No fue posible registrar el abono.'
            });
            return;
        }

        Toast.fire({
            icon: 'success',
            title: resp.Mensaje || 'Abono registrado correctamente.'
        });

        // Imprimir ticket térmico de 80 mm
        if (resp.Data && resp.Data.IdPagoPrestamo > 0) {
            await imprimirTicketPagoPrestamo(cab.IdPrestamo, resp.Data.IdPagoPrestamo);
        }

        // Refrescar resumen/lista del cliente y detalle del préstamo seleccionado
        if (clienteActual && clienteActual.IdCliente) {
            await cargarHistorialCliente(clienteActual.IdCliente, true);
        }
        await seleccionarPrestamo(cab.IdPrestamo);
    } catch (err) {
        console.error('Error al registrar abono:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error de comunicación al registrar el abono.' });
    } finally {
        $card.LoadingOverlay('hide');
        $btn.prop('disabled', false);
    }
}

async function anularAbono(pago) {
    const cab = prestamoSeleccionado?.Cabecera;
    if (!cab) return;

    const confirmacion = await Swal.fire({
        title: `¿Anular abono N° ${pago.IdPagoPrestamo}?`,
        html: `
            <div class="small text-start border rounded-3 p-2 mb-2">
                <div><strong>Préstamo:</strong> ${escaparHtml(cab.CodigoPrestamo)}</div>
                <div><strong>Fecha:</strong> ${escaparHtml(pago.FechaPagoLocal)} &nbsp;|&nbsp; <strong>Monto:</strong> Bs ${formatearBs(pago.MontoPagado)}</div>
            </div>
            <p class="small mb-0">Al anular este pago se recalculará automáticamente el saldo del préstamo. Ingrese el motivo:</p>`,
        input: 'textarea',
        inputPlaceholder: 'Ej: Monto digitado incorrectamente o pago duplicado...',
        inputAttributes: { maxlength: 200, rows: 3 },
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, anular abono',
        cancelButtonText: 'Cancelar',
        preConfirm: (motivo) => {
            const limpio = (motivo || '').trim();
            if (!limpio) {
                Swal.showValidationMessage('Debe ingresar el motivo de anulación del abono.');
                return false;
            }
            return limpio;
        }
    });

    if (!confirmacion.isConfirmed) return;

    const $card = $('#cardHistorialAbonos');
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Prestamos/AnularPago', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                IdPagoPrestamo: pago.IdPagoPrestamo,
                Motivo: confirmacion.value
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'Solo un Administrador puede anular abonos.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        Toast.fire({
            icon: resp?.Valor || 'info',
            title: resp?.Mensaje || 'Proceso finalizado.'
        });

        if (resp && resp.Estado) {
            if (clienteActual && clienteActual.IdCliente) {
                await cargarHistorialCliente(clienteActual.IdCliente, true);
            }
            await seleccionarPrestamo(cab.IdPrestamo);
        }
    } catch (err) {
        console.error('Error al anular abono:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al anular el abono.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}

// fin 