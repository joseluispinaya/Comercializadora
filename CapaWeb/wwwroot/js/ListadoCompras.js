
let tablaData = null;
let pickerInicio = null;
let pickerFin = null;
let select2ClienteInicializado = false;
let idCompraDetalleActual = 0;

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

    inicializarTablaCompras();
    cambiarPanelFiltro('1');
    buscarCompras();

    $('#cboBuscarPor').on('change', function () {
        cambiarPanelFiltro($(this).val());
    });

    $('#btnBuscar').on('click', function () {
        buscarCompras();
    });

    $('#txtBuscarComprobante').on('keydown', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            buscarCompras();
        }
    });

    // Acción: Ver Detalle
    $('#tbData tbody').on('click', '.btn-detalle', function () {
        let fila = $(this).closest('tr');
        if (fila.hasClass('child')) {
            fila = fila.prev();
        }
        const data = tablaData.row(fila).data();
        if (data && data.IdCompra) {
            verDetalleCompra(data.IdCompra);
        }
    });

    // Acción: Anular Compra (solo Administrador)
    $('#tbData tbody').on('click', '.btn-anular', function () {
        let fila = $(this).closest('tr');
        if (fila.hasClass('child')) {
            fila = fila.prev();
        }
        const data = tablaData.row(fila).data();
        if (data && data.IdCompra) {
            anularCompra(data);
        }
    });

    // Reimprimir ticket desde el modal de detalle
    $('#btnImprimirDesdeDetalle').on('click', function () {
        if (idCompraDetalleActual > 0) {
            imprimirTicket(idCompraDetalleActual);
        }
    });
});

function formatearGramosListado(valor) {
    const num = Number(valor);
    if (isNaN(num)) return '0.000';
    return num.toLocaleString('en-US', {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3
    });
}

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
        $('#panelFiltroComprobante').removeClass('d-none');
        setTimeout(() => $('#txtBuscarComprobante').trigger('focus'), 100);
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

function inicializarTablaCompras() {
    tablaData = $('#tbData').DataTable({
        responsive: true,
        ordering: false,
        pageLength: 10,
        language: {
            url: '/assets/plugins/datatables.net/es-ES.json',
            emptyTable: 'No se encontraron compras para el criterio seleccionado.',
            zeroRecords: 'No se encontraron coincidencias.'
        },
        columns: [
            {
                data: null,
                render: function (data, type, row) {
                    const codigo = row.CodigoCompra || '--';
                    const fecha = row.FechaCompraLocal || '--';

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
                    const gramosTxt = formatearGramosListado(row.CantidadGramos);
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
                    const tipoPago = row.TipoPago || 'Efectivo';

                    if (type !== 'display') {
                        return `${row.TotalBs ?? ''} ${totalTxt} ${tipoPago}`;
                    }

                    const esQr = tipoPago.toUpperCase() === 'QR';
                    const badgeClass = esQr ? 'text-bg-primary' : 'text-bg-success';
                    const iconoPago = esQr ? 'fa-qrcode' : 'fa-money-bill-wave';

                    return `
                        <div class="d-flex flex-column align-items-start gap-1">
                            <span class="fw-bold text-success text-nowrap">
                                Bs ${totalTxt}
                            </span>
                            <span class="badge rounded-pill ${badgeClass} bg-opacity-75 px-2 py-1 text-nowrap" style="font-size: 0.72rem;">
                                <i class="fas ${iconoPago} me-1"></i>${escaparHtml(tipoPago)}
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
                    const btnAnularHtml = ES_ADMIN
                        ? `<button type="button" class="btn btn-outline-danger btn-circle btn-circle-sm btn-anular" title="Anular compra">
                               <i class="fas fa-ban"></i>
                           </button>`
                        : '';

                    return `
                        <div class="d-inline-flex align-items-center justify-content-center gap-1">
                            <button type="button" class="btn btn-outline-primary btn-circle btn-circle-sm btn-detalle" title="Ver detalle e imprimir ticket">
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
    let totalGramos = 0;
    let totalBs = 0;

    registros.forEach(item => {
        if (item.Activo !== false) {
            totalGramos += Number(item.CantidadGramos) || 0;
            totalBs += Number(item.TotalBs) || 0;
        }
    });

    $('#lblTotalRegistros').text(registros.length);
    $('#lblTotalGramos').text(`${formatearGramosListado(totalGramos)} g`);
    $('#lblTotalBs').text(`Bs ${formatearBs(totalBs)}`);
}

async function buscarCompras() {
    const criterio = $('#cboBuscarPor').val();

    const payload = {
        FechaInicioStr: null,
        FechaFinStr: null,
        IdCliente: 0,
        TipoPago: null,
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
        const codigo = $('#txtBuscarComprobante').val().trim();
        if (!codigo) {
            Toast.fire({ icon: 'warning', title: 'Ingrese el código o número de comprobante.' });
            $('#txtBuscarComprobante').trigger('focus');
            return;
        }
        payload.Buscar = codigo;
    }

    const $card = $('#cardResultado');
    const $btn = $('#btnBuscar');

    $btn.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Compras/Listar', {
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
                title: resp?.Mensaje || 'No fue posible consultar las compras.'
            });
            return;
        }

        const lista = resp.Data || [];
        actualizarTotalesResumen(lista);
        tablaData.clear().rows.add(lista).draw();
    } catch (err) {
        console.error('Error al listar compras:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al consultar las compras.' });
    } finally {
        $card.LoadingOverlay('hide');
        $btn.prop('disabled', false);
    }
}

async function verDetalleCompra(idCompra) {
    idCompraDetalleActual = 0;

    const $card = $('#cardResultado');
    $card.LoadingOverlay('show');

    try {
        const response = await fetch(`/Compras/ObtenerPorId?idCompra=${encodeURIComponent(idCompra)}`, {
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
                title: resp?.Mensaje || 'No se pudo obtener el detalle de la compra.'
            });
            return;
        }

        const c = resp.Data;
        idCompraDetalleActual = c.IdCompra;

        $('#detCodigoCompra').text(c.CodigoCompra || '--');
        $('#detFechaCompra').text(c.FechaCompraLocal || '--');

        const esQr = (c.TipoPago || '').toUpperCase() === 'QR';
        $('#detBadgeTipoPago')
            .removeClass('text-bg-success text-bg-primary')
            .addClass(esQr ? 'text-bg-primary' : 'text-bg-success')
            .html(`<i class="fas ${esQr ? 'fa-qrcode' : 'fa-money-bill-wave'} me-1"></i>${escaparHtml(c.TipoPago || 'Efectivo')}`);

        $('#detClienteNombre').text(c.ClienteNombre || '--');
        $('#detClienteCi').text(c.ClienteCi || '--');
        $('#detClienteCelular').text((c.ClienteCelular || '').trim() || 'No registrado');
        $('#detClienteDireccion').text((c.ClienteDireccion || '').trim() || 'No registrada');

        $('#detCantidadGramos').text(`${formatearGramosListado(c.CantidadGramos)} g`);
        $('#detPrecioGramo').text(`Bs ${formatearBs(c.PrecioGramo)} / g`);
        $('#detUsuario').text(c.Usuario || '--');
        $('#detTotalBs').text(`Bs ${formatearBs(c.TotalBs)}`);
        $('#detObservacion').text((c.Observacion || '').trim() || 'Sin observaciones.');

        $('#modalDetalleCompra').modal('show');
    } catch (err) {
        console.error('Error al obtener detalle de compra:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar el detalle.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}

async function anularCompra(compra) {
    const confirmacion = await Swal.fire({
        title: `¿Anular compra ${compra.CodigoCompra}?`,
        html: `
            <div class="small text-start border rounded-3 p-2 mb-2">
                <div><strong>Cliente:</strong> ${escaparHtml(compra.ClienteNombre)}</div>
                <div><strong>Peso:</strong> ${formatearGramosListado(compra.CantidadGramos)} g &nbsp;|&nbsp; <strong>Total:</strong> Bs ${formatearBs(compra.TotalBs)}</div>
            </div>
            <p class="small mb-0">Ingrese el motivo obligatorio de la anulación:</p>`,
        input: 'textarea',
        inputPlaceholder: 'Ej: Error en el pesaje o duplicidad de registro...',
        inputAttributes: { maxlength: 200, rows: 3 },
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, anular compra',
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
        const response = await fetch('/Compras/Anular', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                IdCompra: compra.IdCompra,
                Motivo: confirmacion.value
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'Solo un Administrador puede anular compras.' });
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
            await buscarCompras();
        }
    } catch (err) {
        console.error('Error al anular compra:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al anular la compra.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}

// fin anularCompra