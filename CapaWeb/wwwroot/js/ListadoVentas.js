
let tablaData = null;
let pickerInicio = null;
let pickerFin = null;
let select2EmpresaInicializado = false;
let idVentaDetalleActual = 0;

$(function () {
    pickerInicio = flatpickr('#txtFechaInicio', {
        dateFormat: 'd/m/Y',
        defaultDate: 'today',
        maxDate: 'today',
        allowInput: false,
        locale: 'es'
    });

    pickerFin = flatpickr('#txtFechaFin', {
        dateFormat: 'd/m/Y',
        defaultDate: 'today',
        maxDate: 'today',
        allowInput: false,
        locale: 'es'
    });

    inicializarTablaVentas();
    cambiarPanelFiltro('1');
    buscarVentas();

    $('#cboBuscarPor').on('change', function () {
        cambiarPanelFiltro($(this).val());
    });

    $('#btnBuscar').on('click', function () {
        buscarVentas();
    });

    $('#txtBuscarCodigo').on('keydown', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            buscarVentas();
        }
    });

    // Acción: Ver Detalle + Historial de Pagos
    $('#tbData tbody').on('click', '.btn-detalle', function () {
        let fila = $(this).closest('tr');
        if (fila.hasClass('child')) {
            fila = fila.prev();
        }
        const data = tablaData.row(fila).data();
        if (data && data.IdVenta) {
            verDetalleVenta(data.IdVenta);
        }
    });

    // Acción: Anular Venta
    $('#tbData tbody').on('click', '.btn-anular', function () {
        let fila = $(this).closest('tr');
        if (fila.hasClass('child')) {
            fila = fila.prev();
        }
        const data = tablaData.row(fila).data();
        if (data && data.IdVenta) {
            anularVenta(data);
        }
    });

    // Reimprimir comprobante A4 desde el modal de detalle
    $('#btnImprimirDesdeDetalle').on('click', function () {
        if (idVentaDetalleActual > 0) {
            imprimirDocumentoVenta(idVentaDetalleActual);
        }
    });
});

function cambiarPanelFiltro(opcion) {
    $('.filtro-opcion').addClass('d-none');

    if (opcion === '1') {
        $('#panelFiltroFecha').removeClass('d-none');
    } else if (opcion === '2') {
        $('#panelFiltroEmpresa').removeClass('d-none');
        if (!select2EmpresaInicializado) {
            inicializarSelect2EmpresaFiltro();
            select2EmpresaInicializado = true;
        }
    } else if (opcion === '3') {
        $('#panelFiltroCodigo').removeClass('d-none');
        setTimeout(() => $('#txtBuscarCodigo').trigger('focus'), 100);
    } else if (opcion === '4') {
        $('#panelFiltroEstado').removeClass('d-none');
    }
}

function inicializarSelect2EmpresaFiltro() {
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
                            text: `${emp.RazonSocial}${nitTxt}`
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

function obtenerBadgeEstadoPago(idEstadoPago, estadoTexto) {
    const estado = escaparHtml(estadoTexto || 'Pendiente');
    switch (Number(idEstadoPago)) {
        case 3:
            return { clase: 'text-bg-success', icono: 'fa-check-circle', texto: estado };
        case 2:
            return { clase: 'text-bg-info', icono: 'fa-adjust', texto: estado };
        default:
            return { clase: 'text-bg-warning', icono: 'fa-hourglass-half', texto: estado };
    }
}

function inicializarTablaVentas() {
    tablaData = $('#tbData').DataTable({
        responsive: true,
        ordering: false,
        pageLength: 10,
        language: {
            url: '/assets/plugins/datatables.net/es-ES.json',
            emptyTable: 'No se encontraron ventas para el criterio seleccionado.',
            zeroRecords: 'No se encontraron coincidencias.'
        },
        columns: [
            {
                data: null,
                render: function (data, type, row) {
                    const codigo = row.CodigoVenta || '--';
                    const fecha = row.FechaVentaLocal || '--';

                    if (type !== 'display') {
                        return `${codigo} ${fecha}`;
                    }

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-bold text-primary font-monospace text-nowrap">
                                <i class="fas fa-receipt me-1"></i>${escaparHtml(codigo)}
                            </span>
                            <span class="small text-body-secondary text-nowrap">
                                <i class="far fa-clock me-1"></i>${escaparHtml(fecha)}
                            </span>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const nombre = row.EmpresaNombre || '--';
                    const nit = (row.EmpresaNit || '').trim() || 'S/N';

                    if (type !== 'display') {
                        return `${nombre} ${nit}`;
                    }

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-semibold text-truncate" style="max-width: 220px;" title="${escaparHtml(nombre)}">
                                ${escaparHtml(nombre)}
                            </span>
                            <span class="small text-body-secondary text-nowrap">
                                <i class="fas fa-id-badge me-1 opacity-75"></i>NIT: <span class="font-monospace">${escaparHtml(nit)}</span>
                            </span>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const gramosTxt = formatearGramos(row.CantidadGramos);
                    const precioTxt = formatearBs(row.PrecioGramo);

                    if (type !== 'display') {
                        return `${row.CantidadGramos ?? ''} ${gramosTxt} ${row.PrecioGramo ?? ''} ${precioTxt}`;
                    }

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-bold text-warning text-nowrap">
                                <i class="fas fa-weight-hanging me-1"></i>${gramosTxt} g
                            </span>
                            <span class="small text-body-secondary text-nowrap">
                                Bs ${precioTxt} / g
                            </span>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const totalTxt = formatearBs(row.TotalBs);
                    const pagadoTxt = formatearBs(row.TotalPagado);

                    if (type !== 'display') {
                        return `${row.TotalBs ?? ''} ${totalTxt} ${row.TotalPagado ?? ''} ${pagadoTxt}`;
                    }

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-bold text-nowrap">
                                Total: Bs ${totalTxt}
                            </span>
                            <span class="small text-success text-nowrap">
                                <i class="fas fa-check me-1"></i>Cobrado: Bs ${pagadoTxt}
                            </span>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const saldo = Number(row.SaldoPendiente) || 0;
                    const saldoTxt = formatearBs(saldo);
                    const badge = obtenerBadgeEstadoPago(row.IdEstadoPago, row.EstadoPago);

                    if (type !== 'display') {
                        return `${row.SaldoPendiente ?? ''} ${saldoTxt} ${row.EstadoPago || ''}`;
                    }

                    const claseSaldo = saldo > 0 ? 'text-danger' : 'text-success';

                    return `
                        <div class="d-flex flex-column align-items-start gap-1">
                            <span class="fw-bold ${claseSaldo} text-nowrap">
                                Bs ${saldoTxt}
                            </span>
                            <span class="badge rounded-pill ${badge.clase} px-2 py-1 text-nowrap" style="font-size: 0.72rem;">
                                <i class="fas ${badge.icono} me-1"></i>${badge.texto}
                            </span>
                        </div>`;
                }
            },
            {
                data: null,
                orderable: false,
                searchable: false,
                className: 'text-center',
                render: function () {
                    return `
                        <div class="d-inline-flex align-items-center justify-content-center gap-1">
                            <button type="button" class="btn btn-outline-primary btn-circle btn-circle-sm btn-detalle" title="Ver detalle e imprimir comprobante A4">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button type="button" class="btn btn-outline-danger btn-circle btn-circle-sm btn-anular" title="Anular venta">
                                <i class="fas fa-ban"></i>
                            </button>
                        </div>`;
                }
            }
        ]
    });
}

function actualizarTotalesResumen(lista) {
    const registros = Array.isArray(lista) ? lista : [];
    let totalGramos = 0;
    let totalVendido = 0;
    let totalSaldo = 0;

    registros.forEach(item => {
        if (item.Activo !== false) {
            totalGramos += Number(item.CantidadGramos) || 0;
            totalVendido += Number(item.TotalBs) || 0;
            totalSaldo += Number(item.SaldoPendiente) || 0;
        }
    });

    $('#lblTotalRegistros').text(registros.length);
    $('#lblTotalGramos').text(`${formatearGramos(totalGramos)} g`);
    $('#lblTotalVendido').text(`Bs ${formatearBs(totalVendido)}`);
    $('#lblTotalSaldo').text(`Bs ${formatearBs(totalSaldo)}`);
}

async function buscarVentas() {
    const criterio = $('#cboBuscarPor').val();

    const payload = {
        FechaInicioStr: null,
        FechaFinStr: null,
        IdEmpresa: 0,
        IdEstadoPago: 0,
        Buscar: null,
        SoloActivos: true
    };

    if (criterio === '1') {
        const fIni = $('#txtFechaInicio').val().trim();
        const fFin = $('#txtFechaFin').val().trim();

        if (!fIni || !fFin) {
            Toast.fire({ icon: 'warning', title: 'Debe seleccionar el rango de fechas.' });
            return;
        }

        const dtIni = parsearFechaDMY(fIni);
        const dtFin = parsearFechaDMY(fFin);
        if (dtIni && dtFin && dtIni > dtFin) {
            Toast.fire({ icon: 'warning', title: 'La fecha de inicio no puede ser mayor que la fecha de fin.' });
            return;
        }

        payload.FechaInicioStr = fIni;
        payload.FechaFinStr = fFin;
    } else if (criterio === '2') {
        const idEmpresa = parseInt($('#cboBuscarEmpresa').val(), 10) || 0;
        if (idEmpresa <= 0) {
            Toast.fire({ icon: 'warning', title: 'Seleccione una empresa para realizar la búsqueda.' });
            $('#cboBuscarEmpresa').select2('open');
            return;
        }
        payload.IdEmpresa = idEmpresa;
    } else if (criterio === '3') {
        const codigo = $('#txtBuscarCodigo').val().trim();
        if (!codigo) {
            Toast.fire({ icon: 'warning', title: 'Ingrese el código o número de venta.' });
            $('#txtBuscarCodigo').trigger('focus');
            return;
        }
        payload.Buscar = codigo;
    } else if (criterio === '4') {
        payload.IdEstadoPago = parseInt($('#cboEstadoPago').val(), 10) || 0;
    }

    const $card = $('#cardResultado');
    const $btn = $('#btnBuscar');

    $btn.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Ventas/Listar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'Solo un Administrador puede consultar las ventas.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();

        if (!resp || !resp.Estado) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No fue posible consultar las ventas.'
            });
            return;
        }

        const lista = resp.Data || [];
        actualizarTotalesResumen(lista);
        tablaData.clear().rows.add(lista).draw();
    } catch (err) {
        console.error('Error al listar ventas:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al consultar las ventas.' });
    } finally {
        $card.LoadingOverlay('hide');
        $btn.prop('disabled', false);
    }
}

async function verDetalleVenta(idVenta) {
    idVentaDetalleActual = 0;

    const $card = $('#cardResultado');
    $card.LoadingOverlay('show');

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
            Toast.fire({ icon: 'warning', title: 'No tiene permisos para ver el detalle de ventas.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        if (!resp || !resp.Estado || !resp.Data || !resp.Data.Cabecera) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No se pudo obtener el detalle de la venta.'
            });
            return;
        }

        const c = resp.Data.Cabecera;
        const pagos = Array.isArray(resp.Data.Pagos) ? resp.Data.Pagos : [];
        idVentaDetalleActual = c.IdVenta;

        $('#detCodigoVenta').text(c.CodigoVenta || '--');
        $('#detFechaVenta').text(c.FechaVentaLocal || '--');

        if ((c.FechaCancelacionRealLocal || '').trim()) {
            $('#detFechaCancelacion').text(c.FechaCancelacionRealLocal);
            $('#detWrapFechaCancelacion').removeClass('d-none');
        } else {
            $('#detFechaCancelacion').text('--');
            $('#detWrapFechaCancelacion').addClass('d-none');
        }

        const badge = obtenerBadgeEstadoPago(c.IdEstadoPago, c.EstadoPago);
        $('#detBadgeEstado')
            .removeClass('text-bg-warning text-bg-info text-bg-success text-bg-secondary')
            .addClass(badge.clase)
            .html(`<i class="fas ${badge.icono} me-1"></i>${badge.texto}`);

        $('#detEmpresaNombre').text(c.EmpresaNombre || '--');
        $('#detEmpresaNit').text((c.EmpresaNit || '').trim() || 'No registrado');
        $('#detEmpresaContacto').text((c.EmpresaContacto || '').trim() || 'No registrado');
        $('#detEmpresaTelefono').text((c.EmpresaTelefono || '').trim() || 'No registrado');
        $('#detEmpresaDireccion').text((c.EmpresaDireccion || '').trim() || 'No registrada');
        $('#detUsuario').text(c.Usuario || '--');

        $('#detCantidadGramos').text(`${formatearGramos(c.CantidadGramos)} g`);
        $('#detPrecioGramo').text(`Bs ${formatearBs(c.PrecioGramo)} / g`);
        $('#detTotalBs').text(`Bs ${formatearBs(c.TotalBs)}`);
        $('#detTotalPagado').text(`Bs ${formatearBs(c.TotalPagado)}`);

        const saldo = Number(c.SaldoPendiente) || 0;
        $('#detSaldoPendiente')
            .text(`Bs ${formatearBs(saldo)}`)
            .removeClass('text-danger text-success')
            .addClass(saldo > 0 ? 'text-danger' : 'text-success');

        $('#detObservacion').text((c.Observacion || '').trim() || 'Sin observaciones.');

        renderizarHistorialPagosDetalle(pagos);

        $('#modalDetalleVenta').modal('show');
    } catch (err) {
        console.error('Error al obtener detalle de venta:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar el detalle.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}

function renderizarHistorialPagosDetalle(pagos) {
    const $tbody = $('#tbodyDetallePagos');
    const activos = pagos.filter(p => p.Activo !== false).length;

    $('#detCantidadPagos').text(`${activos} ${activos === 1 ? 'pago' : 'pagos'}`);

    if (!pagos.length) {
        $tbody.html(`
            <tr>
                <td colspan="5" class="text-center text-body-secondary py-3">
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
        const obsHtml = obs
            ? `<div class="text-body-secondary">${escaparHtml(obs)}</div>`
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
            </tr>`;
    }).join('');

    $tbody.html(filas);
}

async function anularVenta(venta) {
    if (Number(venta.TotalPagado) > 0) {
        await Swal.fire({
            title: 'No se puede anular',
            html: `La venta <strong>${escaparHtml(venta.CodigoVenta)}</strong> tiene pagos activos por <strong>Bs ${formatearBs(venta.TotalPagado)}</strong>.<br><small>Debe anular primero los pagos desde el módulo de <strong>Cobros / Pagos</strong>.</small>`,
            icon: 'warning',
            confirmButtonText: 'Entendido'
        });
        return;
    }

    const confirmacion = await Swal.fire({
        title: `¿Anular venta ${venta.CodigoVenta}?`,
        html: `
            <div class="small text-start border rounded-3 p-2 mb-2">
                <div><strong>Empresa:</strong> ${escaparHtml(venta.EmpresaNombre)}</div>
                <div><strong>Peso:</strong> ${formatearGramos(venta.CantidadGramos)} g &nbsp;|&nbsp; <strong>Total:</strong> Bs ${formatearBs(venta.TotalBs)}</div>
            </div>
            <p class="small mb-0">Ingrese el motivo obligatorio de la anulación:</p>`,
        input: 'textarea',
        inputPlaceholder: 'Ej: Error en el peso registrado o cancelación de despacho...',
        inputAttributes: { maxlength: 200, rows: 3 },
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, anular venta',
        cancelButtonText: 'Cancelar',
        preConfirm: (motivo) => {
            const limpio = (motivo || '').trim();
            if (!limpio) {
                Swal.showValidationMessage('Debe ingresar el motivo de anulación.');
                return false;
            }
            return limpio;
        }
    });

    if (!confirmacion.isConfirmed) return;

    const $card = $('#cardResultado');
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Ventas/AnularVenta', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                IdVenta: venta.IdVenta,
                Motivo: confirmacion.value
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'Solo un Administrador puede anular ventas.' });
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
            await buscarVentas();
        }
    } catch (err) {
        console.error('Error al anular venta:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al anular la venta.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}