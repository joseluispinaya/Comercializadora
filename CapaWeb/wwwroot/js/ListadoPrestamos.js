
let tablaData = null;
let pickerInicio = null;
let pickerFin = null;
let select2ClienteInicializado = false;
let idPrestamoDetalleActual = 0;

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

    inicializarTablaPrestamos();
    cambiarPanelFiltro('1');
    buscarPrestamos();

    $('#cboBuscarPor').on('change', function () {
        cambiarPanelFiltro($(this).val());
    });

    $('#btnBuscar').on('click', function () {
        buscarPrestamos();
    });

    $('#txtBuscarCodigo').on('keydown', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            buscarPrestamos();
        }
    });

    // Acción: Ver Detalle + Historial de Abonos
    $('#tbData tbody').on('click', '.btn-detalle', function () {
        let fila = $(this).closest('tr');
        if (fila.hasClass('child')) {
            fila = fila.prev();
        }
        const data = tablaData.row(fila).data();
        if (data && data.IdPrestamo) {
            verDetallePrestamo(data.IdPrestamo);
        }
    });

    // Acción: Anular Préstamo (solo Administrador)
    $('#tbData tbody').on('click', '.btn-anular', function () {
        let fila = $(this).closest('tr');
        if (fila.hasClass('child')) {
            fila = fila.prev();
        }
        const data = tablaData.row(fila).data();
        if (data && data.IdPrestamo) {
            anularPrestamo(data);
        }
    });

    // Reimprimir documento desde el modal de detalle
    $('#btnImprimirDesdeDetalle').on('click', function () {
        if (idPrestamoDetalleActual > 0) {
            imprimirDocumentoPrestamo(idPrestamoDetalleActual);
        }
    });
});

function cambiarPanelFiltro(opcion) {
    $('.filtro-opcion').addClass('d-none');

    if (opcion === '1') {
        $('#panelFiltroFecha').removeClass('d-none');
    } else if (opcion === '2') {
        $('#panelFiltroCliente').removeClass('d-none');
        if (!select2ClienteInicializado) {
            inicializarSelect2ClienteFiltro();
            select2ClienteInicializado = true;
        }
    } else if (opcion === '3') {
        $('#panelFiltroCodigo').removeClass('d-none');
        setTimeout(() => $('#txtBuscarCodigo').trigger('focus'), 100);
    } else if (opcion === '4') {
        $('#panelFiltroDeudores').removeClass('d-none');
    }
}

function inicializarSelect2ClienteFiltro() {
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
                        text: `${c.Apellidos} ${c.Nombres} (CI: ${c.NroCi})`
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

function inicializarTablaPrestamos() {
    tablaData = $('#tbData').DataTable({
        responsive: true,
        ordering: false,
        pageLength: 10,
        language: {
            url: '/assets/plugins/datatables.net/es-ES.json',
            emptyTable: 'No se encontraron préstamos para el criterio seleccionado.',
            zeroRecords: 'No se encontraron coincidencias.'
        },
        columns: [
            {
                data: null,
                render: function (data, type, row) {
                    const codigo = row.CodigoPrestamo || '--';
                    const fecha = row.FechaPrestamoLocal || '--';
                    const limite = row.FechaCancelacionStr || '--';

                    if (type !== 'display') {
                        return `${codigo} ${fecha} ${limite}`;
                    }

                    const claseLimite = row.EstaVencido ? 'text-danger fw-semibold' : 'text-body-secondary';

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-bold text-primary font-monospace text-nowrap">
                                <i class="fas fa-file-invoice-dollar me-1"></i>${escaparHtml(codigo)}
                            </span>
                            <span class="small text-body-secondary text-nowrap">
                                <i class="far fa-clock me-1"></i>${escaparHtml(fecha)}
                            </span>
                            <span class="small ${claseLimite} text-nowrap">
                                <i class="far fa-calendar-check me-1"></i>Límite: ${escaparHtml(limite)}
                            </span>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const nombre = row.ClienteNombre || '--';
                    const ci = row.ClienteCi || '--';

                    if (type !== 'display') {
                        return `${nombre} ${ci}`;
                    }

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-semibold text-truncate" style="max-width: 220px;" title="${escaparHtml(nombre)}">
                                ${escaparHtml(nombre)}
                            </span>
                            <span class="small text-body-secondary text-nowrap">
                                <i class="fas fa-id-card me-1 opacity-75"></i>CI: <span class="font-monospace">${escaparHtml(ci)}</span>
                            </span>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const totalTxt = formatearBs(row.MontoTotal);
                    const abonadoTxt = formatearBs(row.TotalAbonado);

                    if (type !== 'display') {
                        return `${row.MontoTotal ?? ''} ${totalTxt} ${row.TotalAbonado ?? ''} ${abonadoTxt}`;
                    }

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-bold text-nowrap">
                                Total: Bs ${totalTxt}
                            </span>
                            <span class="small text-success text-nowrap">
                                <i class="fas fa-check me-1"></i>Abonado: Bs ${abonadoTxt}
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
                        return `${row.SaldoPendiente ?? ''} ${saldoTxt} ${row.EstadoPago || ''} ${row.EstaVencido ? 'Vencido' : ''}`;
                    }

                    const claseSaldo = saldo > 0 ? 'text-danger' : 'text-success';
                    const vencidoHtml = row.EstaVencido
                        ? `<span class="badge rounded-pill text-bg-danger px-2 py-1 text-nowrap" style="font-size: 0.7rem;">
                               <i class="fas fa-exclamation-triangle me-1"></i>Vencido
                           </span>`
                        : '';

                    return `
                        <div class="d-flex flex-column align-items-start gap-1">
                            <span class="fw-bold ${claseSaldo} text-nowrap">
                                Bs ${saldoTxt}
                            </span>
                            <div class="d-flex flex-wrap gap-1">
                                <span class="badge rounded-pill ${badge.clase} px-2 py-1 text-nowrap" style="font-size: 0.72rem;">
                                    <i class="fas ${badge.icono} me-1"></i>${badge.texto}
                                </span>
                                ${vencidoHtml}
                            </div>
                        </div>`;
                }
            },
            {
                data: null,
                orderable: false,
                searchable: false,
                className: 'text-center',
                render: function () {
                    const esAdmin = typeof ES_ADMIN !== 'undefined' && ES_ADMIN;
                    const btnAnularHtml = esAdmin
                        ? `<button type="button" class="btn btn-outline-danger btn-circle btn-circle-sm btn-anular" title="Anular préstamo">
                               <i class="fas fa-ban"></i>
                           </button>`
                        : '';

                    return `
                        <div class="d-inline-flex align-items-center justify-content-center gap-1">
                            <button type="button" class="btn btn-outline-primary btn-circle btn-circle-sm btn-detalle" title="Ver detalle e imprimir documento">
                                <i class="fas fa-eye"></i>
                            </button>
                            ${btnAnularHtml}
                        </div>`;
                }
            }
        ]
    });
}

function actualizarTotalesResumen(lista) {
    const registros = Array.isArray(lista) ? lista : [];
    let totalPrestado = 0;
    let totalSaldo = 0;

    registros.forEach(item => {
        if (item.Activo !== false) {
            totalPrestado += Number(item.MontoTotal) || 0;
            totalSaldo += Number(item.SaldoPendiente) || 0;
        }
    });

    $('#lblTotalRegistros').text(registros.length);
    $('#lblTotalPrestado').text(`Bs ${formatearBs(totalPrestado)}`);
    $('#lblTotalSaldo').text(`Bs ${formatearBs(totalSaldo)}`);
}

async function buscarPrestamos() {
    const criterio = $('#cboBuscarPor').val();

    const payload = {
        FechaInicioStr: null,
        FechaFinStr: null,
        IdCliente: 0,
        IdEstadoPago: 0,
        SoloDeudores: false,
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
        const idCliente = parseInt($('#cboBuscarCliente').val(), 10) || 0;
        if (idCliente <= 0) {
            Toast.fire({ icon: 'warning', title: 'Seleccione un cliente para realizar la búsqueda.' });
            $('#cboBuscarCliente').select2('open');
            return;
        }
        payload.IdCliente = idCliente;
    } else if (criterio === '3') {
        const codigo = $('#txtBuscarCodigo').val().trim();
        if (!codigo) {
            Toast.fire({ icon: 'warning', title: 'Ingrese el código o número de préstamo.' });
            $('#txtBuscarCodigo').trigger('focus');
            return;
        }
        payload.Buscar = codigo;
    } else if (criterio === '4') {
        payload.SoloDeudores = true;
        payload.IdEstadoPago = parseInt($('#cboEstadoDeudor').val(), 10) || 0;
    }

    const $card = $('#cardResultado');
    const $btn = $('#btnBuscar');

    $btn.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Prestamos/Listar', {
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

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();

        if (!resp || !resp.Estado) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No fue posible consultar los préstamos.'
            });
            return;
        }

        const lista = resp.Data || [];
        actualizarTotalesResumen(lista);
        tablaData.clear().rows.add(lista).draw();
    } catch (err) {
        console.error('Error al listar préstamos:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al consultar los préstamos.' });
    } finally {
        $card.LoadingOverlay('hide');
        $btn.prop('disabled', false);
    }
}

async function verDetallePrestamo(idPrestamo) {
    idPrestamoDetalleActual = 0;

    const $card = $('#cardResultado');
    $card.LoadingOverlay('show');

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
                title: resp?.Mensaje || 'No se pudo obtener el detalle del préstamo.'
            });
            return;
        }

        const c = resp.Data.Cabecera;
        const pagos = Array.isArray(resp.Data.Pagos) ? resp.Data.Pagos : [];
        idPrestamoDetalleActual = c.IdPrestamo;

        $('#detCodigoPrestamo').text(c.CodigoPrestamo || '--');
        $('#detFechaPrestamo').text(c.FechaPrestamoLocal || '--');
        $('#detFechaCancelacion').text(c.FechaCancelacionStr || '--');

        const badge = obtenerBadgeEstadoPago(c.IdEstadoPago, c.EstadoPago);
        $('#detBadgeEstado')
            .removeClass('text-bg-warning text-bg-info text-bg-success text-bg-secondary')
            .addClass(badge.clase)
            .html(`<i class="fas ${badge.icono} me-1"></i>${badge.texto}`);

        if (c.EstaVencido) {
            $('#detBadgeVencido').removeClass('d-none');
        } else {
            $('#detBadgeVencido').addClass('d-none');
        }

        $('#detClienteNombre').text(c.ClienteNombre || '--');
        $('#detClienteCi').text(c.ClienteCi || '--');
        $('#detClienteCelular').text((c.ClienteCelular || '').trim() || 'No registrado');
        $('#detClienteDireccion').text((c.ClienteDireccion || '').trim() || 'No registrada');
        $('#detUsuario').text(c.Usuario || '--');

        $('#detMontoCapital').text(`Bs ${formatearBs(c.MontoCapital)}`);
        $('#detMontoInteres').text(`Bs ${formatearBs(c.MontoInteres)}`);
        $('#detMontoTotal').text(`Bs ${formatearBs(c.MontoTotal)}`);
        $('#detTotalAbonado').text(`Bs ${formatearBs(c.TotalAbonado)}`);

        const saldo = Number(c.SaldoPendiente) || 0;
        $('#detSaldoPendiente')
            .text(`Bs ${formatearBs(saldo)}`)
            .removeClass('text-danger text-success')
            .addClass(saldo > 0 ? 'text-danger' : 'text-success');

        $('#detGarantia').text((c.Garantia || '').trim() || 'Sin garantía registrada.');
        $('#detObservacion').text((c.Observacion || '').trim() || 'Sin observaciones.');

        renderizarHistorialPagosDetalle(pagos);

        $('#modalDetallePrestamo').modal('show');
    } catch (err) {
        console.error('Error al obtener detalle de préstamo:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar el detalle.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}

function renderizarHistorialPagosDetalle(pagos) {
    const $tbody = $('#tbodyDetallePagos');
    const activos = pagos.filter(p => p.Activo !== false).length;

    $('#detCantidadPagos').text(`${activos} ${activos === 1 ? 'abono' : 'abonos'}`);

    if (!pagos.length) {
        $tbody.html(`
            <tr>
                <td colspan="5" class="text-center text-body-secondary py-3">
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

async function anularPrestamo(prestamo) {
    // Validación temprana para evitar escribir un motivo si ya tiene abonos activos
    if (Number(prestamo.TotalAbonado) > 0) {
        await Swal.fire({
            title: 'No se puede anular',
            html: `El préstamo <strong>${escaparHtml(prestamo.CodigoPrestamo)}</strong> tiene abonos activos por <strong>Bs ${formatearBs(prestamo.TotalAbonado)}</strong>.<br><small>Debe anular primero los abonos desde el módulo de <strong>Registrar Pago</strong>.</small>`,
            icon: 'warning',
            confirmButtonText: 'Entendido'
        });
        return;
    }

    const confirmacion = await Swal.fire({
        title: `¿Anular préstamo ${prestamo.CodigoPrestamo}?`,
        html: `
            <div class="small text-start border rounded-3 p-2 mb-2">
                <div><strong>Cliente:</strong> ${escaparHtml(prestamo.ClienteNombre)}</div>
                <div><strong>Total:</strong> Bs ${formatearBs(prestamo.MontoTotal)} &nbsp;|&nbsp; <strong>Saldo:</strong> Bs ${formatearBs(prestamo.SaldoPendiente)}</div>
            </div>
            <p class="small mb-0">Ingrese el motivo obligatorio de la anulación:</p>`,
        input: 'textarea',
        inputPlaceholder: 'Ej: Error en el monto registrado o cancelación de solicitud...',
        inputAttributes: { maxlength: 200, rows: 3 },
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, anular préstamo',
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
        const response = await fetch('/Prestamos/AnularPrestamo', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                IdPrestamo: prestamo.IdPrestamo,
                Motivo: confirmacion.value
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'Solo un Administrador puede anular préstamos.' });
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
            await buscarPrestamos();
        }
    } catch (err) {
        console.error('Error al anular préstamo:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al anular el préstamo.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}

// fin