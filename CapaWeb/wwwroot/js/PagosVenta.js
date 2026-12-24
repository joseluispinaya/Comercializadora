
let empresaActual = null;
let ventasEmpresa = [];
let ventaSeleccionada = null; // { Cabecera, Pagos }
let idVentaActiva = 0;

$(function () {
    inicializarSelect2EmpresaPago();

    $('#cboBuscarEmpresa').on('select2:select', function (e) {
        const data = e.params.data.dataCompleta;
        if (data && data.IdEmpresa) {
            empresaActual = data;
            idVentaActiva = 0;
            ventaSeleccionada = null;
            cargarVentasEmpresa(data.IdEmpresa);
        }
    });

    $('#cboBuscarEmpresa').on('select2:clear', function () {
        reiniciarVistaPagos();
    });

    $('#chkSoloPendientes').on('change', function () {
        renderizarListaVentasEmpresa();
    });

    // Seleccionar una venta de la lista izquierda
    $('#listaVentasEmpresa').on('click', '.item-venta', function () {
        const idVenta = parseInt($(this).data('id'), 10) || 0;
        if (idVenta > 0) {
            seleccionarVenta(idVenta);
        }
    });

    // Imprimir comprobante completo A4 de la venta seleccionada
    $('#btnImprimirVentaCompleta').on('click', function () {
        if (idVentaActiva > 0) {
            imprimirDocumentoVenta(idVentaActiva);
        }
    });

    // Cálculo en vivo del saldo restante
    $('#txtMontoPagado').on('input', function () {
        const filtrado = $(this).val().replace(/[^0-9.,]/g, '');
        if ($(this).val() !== filtrado) {
            $(this).val(filtrado);
        }
        recalcularSaldoPago();
    });

    // Botón rápido "Saldar"
    $('#btnSaldarTodo').on('click', function () {
        if (!ventaSeleccionada || !ventaSeleccionada.Cabecera) return;
        const saldo = Number(ventaSeleccionada.Cabecera.SaldoPendiente) || 0;
        if (saldo > 0) {
            $('#txtMontoPagado').val(saldo.toFixed(2));
            recalcularSaldoPago();
            $('#txtMontoPagado').trigger('focus');
        }
    });

    $('#btnLimpiarPago').on('click', function () {
        limpiarFormularioPago();
    });

    $('#frmPagoVenta').on('submit', function (e) {
        e.preventDefault();
        registrarPago();
    });

    // Reimprimir recibo individual A4 desde el historial
    $('#tbodyHistorialPagos').on('click', '.btn-recibo-pago', function () {
        const idPago = parseInt($(this).data('idpago'), 10) || 0;
        if (idVentaActiva > 0 && idPago > 0) {
            imprimirReciboPagoVenta(idVentaActiva, idPago);
        }
    });

    // Anular pago de venta
    $('#tbodyHistorialPagos').on('click', '.btn-anular-pago', function () {
        const idPago = parseInt($(this).data('idpago'), 10) || 0;
        if (idPago > 0 && ventaSeleccionada && Array.isArray(ventaSeleccionada.Pagos)) {
            const pago = ventaSeleccionada.Pagos.find(p => Number(p.IdPagoVenta) === idPago);
            if (pago) {
                anularPago(pago);
            }
        }
    });
});

function inicializarSelect2EmpresaPago() {
    $('#cboBuscarEmpresa').empty().select2({
        placeholder: 'Buscar empresa por razón social o NIT...',
        allowClear: true,
        width: '100%',
        language: 'es',
        minimumInputLength: 2,
        ajax: {
            url: '/Empresas/Filtrar',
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
                    results: resp.Data.map(emp => {
                        const nitTxt = emp.Nit ? ` (NIT: ${emp.Nit})` : '';
                        return {
                            id: emp.IdEmpresa,
                            text: `${emp.RazonSocial}${nitTxt}`,
                            dataCompleta: emp
                        };
                    })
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
    empresaActual = null;
    ventasEmpresa = [];
    ventaSeleccionada = null;
    idVentaActiva = 0;

    $('#divResumenEmpresa').addClass('d-none');
    $('#divResumenVacio').removeClass('d-none');

    $('#listaVentasEmpresa').html(`
        <div class="text-center text-body-secondary py-5 small">
            <i class="fas fa-building fa-2x mb-2 opacity-50 d-block"></i>
            Busque una empresa en la parte superior para listar sus ventas.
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

async function cargarVentasEmpresa(idEmpresa, mantenerSeleccion = false) {
    const $cardLista = $('#cardVentasEmpresa');
    $cardLista.LoadingOverlay('show');

    try {
        const response = await fetch('/Ventas/Listar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                FechaInicioStr: null,
                FechaFinStr: null,
                IdEmpresa: idEmpresa,
                IdEstadoPago: 0,
                Buscar: null,
                SoloActivos: true
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'No tiene permisos para acceder a este módulo.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        if (!resp || !resp.Estado) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No fue posible consultar las ventas de la empresa.'
            });
            return;
        }

        ventasEmpresa = Array.isArray(resp.Data) ? resp.Data : [];

        // Datos de la empresa en el resumen superior
        $('#lblResumenNombre').text(empresaActual?.RazonSocial || '--');
        $('#lblResumenNit').text((empresaActual?.Nit || '').trim() || 'S/N');
        $('#lblResumenTelefono').html(
            empresaActual?.Telefono ? `<i class="fas fa-phone-alt me-1"></i>${escaparHtml(empresaActual.Telefono)}` : ''
        );

        actualizarResumenActivoEmpresa();

        $('#divResumenVacio').addClass('d-none');
        $('#divResumenEmpresa').removeClass('d-none');

        if (!mantenerSeleccion) {
            $('#panelDetallePago').addClass('d-none');
            $('#cardPlaceholderPago').removeClass('d-none');
            idVentaActiva = 0;
            ventaSeleccionada = null;
        }

        renderizarListaVentasEmpresa();

        // Preseleccionar automáticamente si existe una sola venta pendiente
        if (!mantenerSeleccion) {
            const conSaldo = ventasEmpresa.filter(v => Number(v.SaldoPendiente) > 0);
            if (conSaldo.length === 1) {
                await seleccionarVenta(conSaldo[0].IdVenta);
            }
        }
    } catch (err) {
        console.error('Error al cargar ventas de la empresa:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al consultar las ventas de la empresa.' });
    } finally {
        $cardLista.LoadingOverlay('hide');
    }
}

function actualizarResumenActivoEmpresa() {
    const pendientes = ventasEmpresa.filter(v => Number(v.SaldoPendiente) > 0);

    let totalActivo = 0;
    let pagadoActivo = 0;
    let saldoActivo = 0;

    pendientes.forEach(v => {
        totalActivo += Number(v.TotalBs) || 0;
        pagadoActivo += Number(v.TotalPagado) || 0;
        saldoActivo += Number(v.SaldoPendiente) || 0;
    });

    $('#lblResumenActivas').text(pendientes.length);
    $('#lblResumenTotal').text(`Bs ${formatearBs(totalActivo)}`);
    $('#lblResumenPagado').text(`Bs ${formatearBs(pagadoActivo)}`);
    $('#lblResumenSaldo').text(`Bs ${formatearBs(saldoActivo)}`);
}

function renderizarListaVentasEmpresa() {
    const $contenedor = $('#listaVentasEmpresa');
    const soloPendientes = $('#chkSoloPendientes').is(':checked');

    const lista = soloPendientes
        ? ventasEmpresa.filter(v => Number(v.SaldoPendiente) > 0)
        : ventasEmpresa;

    if (!ventasEmpresa.length) {
        $contenedor.html(`
            <div class="text-center text-body-secondary py-5 small">
                <i class="fas fa-folder-open fa-2x mb-2 opacity-50 d-block"></i>
                Esta empresa no tiene ventas registradas.
            </div>`);
        return;
    }

    if (!lista.length) {
        $contenedor.html(`
            <div class="text-center text-body-secondary py-4 small">
                <i class="fas fa-check-circle text-success fa-2x mb-2 d-block"></i>
                Esta empresa no tiene ventas con saldo pendiente.<br>
                Desactive <strong>"Solo con saldo"</strong> para consultar ventas ya canceladas.
            </div>`);
        return;
    }

    const html = lista.map(v => {
        const badge = obtenerBadgeEstado(v.IdEstadoPago, v.EstadoPago);
        const esActiva = Number(v.IdVenta) === Number(idVentaActiva);
        const saldo = Number(v.SaldoPendiente) || 0;

        return `
            <div class="border rounded-3 p-3 item-venta ${esActiva ? 'activo bg-primary-subtle' : ''}" data-id="${v.IdVenta}">
                <div class="d-flex align-items-center justify-content-between gap-2 mb-1">
                    <span class="fw-bold text-primary font-monospace">${escaparHtml(v.CodigoVenta)}</span>
                    <span class="badge rounded-pill ${badge.clase} text-nowrap" style="font-size: 0.72rem;">
                        <i class="fas ${badge.icono} me-1"></i>${badge.texto}
                    </span>
                </div>

                <div class="d-flex justify-content-between small text-body-secondary mb-2">
                    <span><i class="far fa-clock me-1"></i>${escaparHtml(v.FechaVentaLocal || '--')}</span>
                    <span class="fw-semibold text-warning">
                        <i class="fas fa-weight-hanging me-1"></i>${formatearGramos(v.CantidadGramos)} g
                    </span>
                </div>

                <div class="d-flex justify-content-between align-items-center pt-2 border-top small">
                    <div>
                        <span class="text-body-secondary">Total:</span>
                        <strong>Bs ${formatearBs(v.TotalBs)}</strong>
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

async function seleccionarVenta(idVenta) {
    idVentaActiva = idVenta;

    $('#listaVentasEmpresa .item-venta').removeClass('activo bg-primary-subtle');
    $(`#listaVentasEmpresa .item-venta[data-id="${idVenta}"]`).addClass('activo bg-primary-subtle');

    $('#cardPlaceholderPago').addClass('d-none');
    $('#panelDetallePago').removeClass('d-none');
    $('#cardFormPago').LoadingOverlay('show');

    try {
        const response = await fetch(`/Ventas/ObtenerCompleta?idVenta=${encodeURIComponent(idVenta)}`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'No tiene permisos para consultar esta venta.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        if (!resp || !resp.Estado || !resp.Data || !resp.Data.Cabecera) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No se pudo cargar el detalle de la venta.'
            });
            return;
        }

        ventaSeleccionada = resp.Data;
        renderizarDetalleVentaSeleccionada();
    } catch (err) {
        console.error('Error al seleccionar venta:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar la venta.' });
    } finally {
        $('#cardFormPago').LoadingOverlay('hide');
    }
}

function renderizarDetalleVentaSeleccionada() {
    const cab = ventaSeleccionada.Cabecera;
    const pagos = Array.isArray(ventaSeleccionada.Pagos) ? ventaSeleccionada.Pagos : [];
    const saldo = Number(cab.SaldoPendiente) || 0;

    $('#lblPagoCodigo').text(cab.CodigoVenta || '--');
    $('#lblPagoFechaVenta').text(cab.FechaVentaLocal || '--');

    const badge = obtenerBadgeEstado(cab.IdEstadoPago, cab.EstadoPago);
    $('#badgePagoEstado')
        .removeClass('text-bg-warning text-bg-info text-bg-success text-bg-secondary')
        .addClass(badge.clase)
        .html(`<i class="fas ${badge.icono} me-1"></i>${badge.texto}`);

    $('#lblSaldoActual')
        .text(`Bs ${formatearBs(saldo)}`)
        .removeClass('text-danger text-success')
        .addClass(saldo > 0 ? 'text-danger' : 'text-success');

    $('#lblPagoPesoPrecio').text(`${formatearGramos(cab.CantidadGramos)} g × Bs ${formatearBs(cab.PrecioGramo)}`);
    $('#lblPagoMontoTotal').text(`Bs ${formatearBs(cab.TotalBs)}`);
    $('#lblPagoTotalPagado').text(`Bs ${formatearBs(cab.TotalPagado)}`);

    if (saldo <= 0) {
        $('#frmPagoVenta').addClass('d-none');
        $('#alertaVentaPagada').removeClass('d-none').addClass('d-flex');
    } else {
        $('#alertaVentaPagada').addClass('d-none').removeClass('d-flex');
        $('#frmPagoVenta').removeClass('d-none');
        limpiarFormularioPago();
        setTimeout(() => $('#txtMontoPagado').trigger('focus'), 100);
    }

    renderizarTablaPagos(pagos);
}

function limpiarFormularioPago() {
    const saldo = ventaSeleccionada?.Cabecera ? Number(ventaSeleccionada.Cabecera.SaldoPendiente) || 0 : 0;

    $('#txtMontoPagado').val('');
    $('#txtObservacionPago').val('');
    $('#rbPagoVentaEfectivo').prop('checked', true);
    $('#txtNuevoSaldo')
        .val(formatearBs(saldo))
        .removeClass('text-success text-danger');
    $('#lblPreviewSaldo')
        .removeClass('text-danger text-success fw-semibold')
        .addClass('text-body-secondary')
        .text('Ingrese el monto recibido de la empresa para calcular el saldo restante.');
}

function recalcularSaldoPago() {
    if (!ventaSeleccionada || !ventaSeleccionada.Cabecera) {
        return { valido: false, monto: 0, nuevoSaldo: 0 };
    }

    const saldoActual = Math.round((Number(ventaSeleccionada.Cabecera.SaldoPendiente) || 0) * 100) / 100;
    const raw = $('#txtMontoPagado').val().trim();
    const $txtNuevoSaldo = $('#txtNuevoSaldo');
    const $preview = $('#lblPreviewSaldo');

    if (!raw) {
        $txtNuevoSaldo.val(formatearBs(saldoActual)).removeClass('text-success text-danger');
        $preview
            .removeClass('text-danger text-success fw-semibold')
            .addClass('text-body-secondary')
            .text('Ingrese el monto recibido de la empresa para calcular el saldo restante.');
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
            .html(`<i class="fas fa-exclamation-triangle me-1"></i>El pago supera el saldo pendiente actual (Bs ${formatearBs(saldoActual)}).`);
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
            .html('<i class="fas fa-check-double me-1"></i>Con este cobro la venta quedará <strong>cancelada en su totalidad</strong>.');
    } else {
        $preview
            .removeClass('text-danger text-body-secondary')
            .addClass('text-success fw-semibold')
            .html(`<i class="fas fa-check-circle me-1"></i>Cobro parcial: quedará un saldo por cobrar de <strong>Bs ${formatearBs(nuevoSaldo)}</strong>.`);
    }

    return { valido: true, monto, nuevoSaldo };
}

function renderizarTablaPagos(pagos) {
    const $tbody = $('#tbodyHistorialPagos');
    const activos = pagos.filter(p => p.Activo !== false).length;

    $('#lblCantidadPagos').text(`${activos} ${activos === 1 ? 'pago' : 'pagos'}`);

    if (!pagos.length) {
        $tbody.html(`
            <tr>
                <td colspan="6" class="text-center text-body-secondary py-3">
                    No existen pagos registrados para esta venta.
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

        const btnRecibo = `
            <button type="button" class="btn btn-outline-primary btn-circle btn-circle-sm btn-recibo-pago"
                    data-idpago="${p.IdPagoVenta}" title="Imprimir recibo de cobro (A4)">
                <i class="fas fa-print"></i>
            </button>`;

        const btnAnular = esActivo
            ? `<button type="button" class="btn btn-outline-danger btn-circle btn-circle-sm btn-anular-pago"
                       data-idpago="${p.IdPagoVenta}" title="Anular pago">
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
                        ${btnRecibo}
                        ${btnAnular}
                    </div>
                </td>
            </tr>`;
    }).join('');

    $tbody.html(filas);
}

async function registrarPago() {
    if (!ventaSeleccionada || !ventaSeleccionada.Cabecera) {
        Toast.fire({ icon: 'warning', title: 'Debe seleccionar una venta primero.' });
        return;
    }

    const calculo = recalcularSaldoPago();
    if (!calculo.valido || calculo.monto <= 0) {
        Toast.fire({ icon: 'warning', title: 'Ingrese un monto válido que no supere el saldo pendiente.' });
        $('#txtMontoPagado').trigger('focus');
        return;
    }

    const cab = ventaSeleccionada.Cabecera;
    const tipoPago = $('input[name="rbTipoPagoVenta"]:checked').val() || 'Efectivo';
    const observacion = $('#txtObservacionPago').val().trim();

    const confirmacion = await Swal.fire({
        title: `¿Confirmar cobro de venta ${cab.CodigoVenta}?`,
        html: `
            <div class="text-start small border rounded-3 p-3">
                <div><strong>Empresa:</strong> ${escaparHtml(cab.EmpresaNombre)}</div>
                <div><strong>Saldo actual:</strong> Bs ${formatearBs(cab.SaldoPendiente)}</div>
                <div><strong>Medio de pago:</strong> ${escaparHtml(tipoPago)}</div>
                <hr class="my-2" />
                <div class="fs-6 text-success"><strong>Monto cobrado: Bs ${formatearBs(calculo.monto)}</strong></div>
                <div class="mt-1"><strong>Nuevo saldo por cobrar:</strong>
                    <span class="${calculo.nuevoSaldo === 0 ? 'text-success fw-bold' : 'text-danger fw-bold'}">
                        Bs ${formatearBs(calculo.nuevoSaldo)}
                    </span>
                </div>
            </div>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#198754',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, registrar cobro',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const $btn = $('#btnRegistrarPago');
    const $card = $('#cardFormPago');

    $btn.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Ventas/RegistrarPago', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                IdVenta: cab.IdVenta,
                MontoPagado: calculo.monto,
                TipoPago: tipoPago,
                Observacion: observacion || null
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'Solo un Administrador puede registrar cobros de ventas.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        if (!resp || !resp.Estado) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No fue posible registrar el cobro.'
            });
            return;
        }

        Toast.fire({
            icon: 'success',
            title: resp.Mensaje || 'Cobro registrado correctamente.'
        });

        // Abrir comprobante A4 del pago registrado
        if (resp.Data && resp.Data.IdPagoVenta > 0) {
            await imprimirReciboPagoVenta(cab.IdVenta, resp.Data.IdPagoVenta);
        }

        // Refrescar lista de la empresa y detalle de la venta actual
        if (empresaActual && empresaActual.IdEmpresa) {
            await cargarVentasEmpresa(empresaActual.IdEmpresa, true);
        }
        await seleccionarVenta(cab.IdVenta);
    } catch (err) {
        console.error('Error al registrar cobro de venta:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error de comunicación al registrar el cobro.' });
    } finally {
        $card.LoadingOverlay('hide');
        $btn.prop('disabled', false);
    }
}

async function anularPago(pago) {
    const cab = ventaSeleccionada?.Cabecera;
    if (!cab) return;

    const confirmacion = await Swal.fire({
        title: `¿Anular pago N° ${pago.IdPagoVenta}?`,
        html: `
            <div class="small text-start border rounded-3 p-2 mb-2">
                <div><strong>Venta:</strong> ${escaparHtml(cab.CodigoVenta)} (${escaparHtml(cab.EmpresaNombre)})</div>
                <div><strong>Fecha:</strong> ${escaparHtml(pago.FechaPagoLocal)} &nbsp;|&nbsp; <strong>Monto:</strong> Bs ${formatearBs(pago.MontoPagado)}</div>
            </div>
            <p class="small mb-0">Al anular este pago se recalculará automáticamente el saldo de la venta. Ingrese el motivo:</p>`,
        input: 'textarea',
        inputPlaceholder: 'Ej: Monto registrado incorrectamente o pago duplicado...',
        inputAttributes: { maxlength: 200, rows: 3 },
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, anular pago',
        cancelButtonText: 'Cancelar',
        preConfirm: (motivo) => {
            const limpio = (motivo || '').trim();
            if (!limpio) {
                Swal.showValidationMessage('Debe ingresar el motivo de anulación del pago.');
                return false;
            }
            return limpio;
        }
    });

    if (!confirmacion.isConfirmed) return;

    const $card = $('#cardHistorialPagos');
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Ventas/AnularPago', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                IdPagoVenta: pago.IdPagoVenta,
                Motivo: confirmacion.value
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'Solo un Administrador puede anular pagos de ventas.' });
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
            if (empresaActual && empresaActual.IdEmpresa) {
                await cargarVentasEmpresa(empresaActual.IdEmpresa, true);
            }
            await seleccionarVenta(cab.IdVenta);
        }
    } catch (err) {
        console.error('Error al anular pago de venta:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al anular el pago.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}