
let tablaHistorial = null;
let pickerInicio = null;
let pickerFin = null;

$(function () {
    pickerInicio = flatpickr('#txtFechaInicio', {
        dateFormat: 'd/m/Y',
        maxDate: 'today',
        allowInput: false,
        locale: 'es'
    });

    pickerFin = flatpickr('#txtFechaFin', {
        dateFormat: 'd/m/Y',
        maxDate: 'today',
        allowInput: false,
        locale: 'es'
    });

    inicializarTabla();
    cargarPrecioVigente();
    listarHistorial();

    $('#frmPrecioOro').on('submit', function (e) {
        e.preventDefault();
        registrarNuevoPrecio();
    });

    $('#btnFiltrarHistorial').on('click', function () {
        listarHistorial();
    });

    $('#btnLimpiarFiltro').on('click', function () {
        if (pickerInicio) pickerInicio.clear();
        if (pickerFin) pickerFin.clear();
        listarHistorial();
    });
});

function inicializarTabla() {
    tablaHistorial = $('#tbHistorialPrecio').DataTable({
        responsive: true,
        autoWidth: false,
        ordering: false, // Respeta el orden cronológico DESC de SQL Server
        pageLength: 10,
        language: {
            url: '/assets/plugins/datatables.net/es-ES.json',
            emptyTable: 'No existen cotizaciones registradas para el criterio seleccionado.',
            zeroRecords: 'No se encontraron coincidencias.'
        },
        columns: [
            {
                data: null,
                render: function (data, type, row) {
                    const compra = formatearBs(row.PrecioCompraGramo);
                    const bolsa = row.PrecioReferenciaBolsa != null
                        ? formatearBs(row.PrecioReferenciaBolsa)
                        : null;

                    if (type !== 'display') {
                        return `${compra} ${bolsa || ''}`;
                    }

                    const bolsaHtml = bolsa
                        ? `<span class="small text-body-secondary text-nowrap">
                               <i class="fas fa-globe me-1 opacity-75"></i>Bolsa: ${bolsa}
                           </span>`
                        : `<span class="small text-body-secondary fst-italic text-nowrap">
                               Sin ref. de bolsa
                           </span>`;

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-bold text-warning text-nowrap">
                                <i class="fas fa-coins me-1"></i>Bs ${compra} / g
                            </span>
                            ${bolsaHtml}
                        </div>`;
                }
            },
            {
                data: 'Observacion',
                render: function (data, type) {
                    const obs = (data || '').trim();
                    if (type !== 'display') return obs;
                    return obs
                        ? `<span>${escaparHtml(obs)}</span>`
                        : '<span class="text-body-secondary small fst-italic">Sin observación</span>';
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const usuario = row.Usuario || 'Usuario';
                    const fecha = (row.FechaRegistroLocal || '').trim();

                    if (type !== 'display') {
                        return `${usuario} ${fecha}`;
                    }

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-semibold text-truncate" style="max-width: 180px;">
                                ${escaparHtml(usuario)}
                            </span>
                            <span class="small text-body-secondary text-nowrap">
                                <i class="far fa-clock me-1"></i>${escaparHtml(fecha || '--')}
                            </span>
                        </div>`;
                }
            },
            {
                data: 'Activo',
                className: 'text-center',
                render: function (data, type) {
                    if (type !== 'display') return data ? 'Vigente' : 'Histórico';

                    return data
                        ? '<span class="badge rounded-pill text-bg-success px-3 py-1 text-nowrap"><i class="fas fa-check-circle me-1"></i>Vigente</span>'
                        : '<span class="badge rounded-pill text-bg-secondary px-3 py-1 text-nowrap"><i class="fas fa-history me-1"></i>Histórico</span>';
                }
            }
        ]
    });
}

async function cargarPrecioVigente() {
    const $card = $('#cardPrecioVigente');
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Configuracion/ObtenerPrecioVigente', {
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

        const res = await response.json();

        if (!res || !res.Estado || !res.Data) {
            $('#lblPrecioVigente').text('Sin definir');
            $('#lblRefBolsaVigente').text('--');
            $('#lblUsuarioVigente').text('--');
            $('#lblFechaVigente').text('--');
            $('#badgeEstadoPrecio')
                .removeClass('text-bg-warning')
                .addClass('text-bg-secondary')
                .html('<i class="fas fa-exclamation-circle me-1"></i>Pendiente');
            return;
        }

        const p = res.Data;
        $('#lblPrecioVigente').text(`Bs ${formatearBs(p.PrecioCompraGramo)}`);
        $('#lblRefBolsaVigente').text(
            p.PrecioReferenciaBolsa != null ? formatearBs(p.PrecioReferenciaBolsa) : 'No registrada'
        );
        $('#lblUsuarioVigente').text(p.Usuario || '--');
        $('#lblFechaVigente').text(p.FechaRegistroLocal || '--');
        $('#badgeEstadoPrecio')
            .removeClass('text-bg-secondary')
            .addClass('text-bg-warning')
            .html('<i class="fas fa-star me-1"></i>Vigente');
    } catch (err) {
        console.error('Error al cargar precio vigente:', err);
        Toast.fire({ icon: 'error', title: 'Error al consultar el precio vigente.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}

async function listarHistorial() {
    const fechaInicioStr = $('#txtFechaInicio').val().trim();
    const fechaFinStr = $('#txtFechaFin').val().trim();

    const dtIni = parsearFechaDMY(fechaInicioStr);
    const dtFin = parsearFechaDMY(fechaFinStr);

    if (dtIni && dtFin && dtIni > dtFin) {
        Toast.fire({ icon: 'warning', title: 'La fecha de inicio no puede ser mayor que la fecha de fin.' });
        return;
    }

    const $card = $('#cardHistorialPrecio');
    const $btnFiltrar = $('#btnFiltrarHistorial');

    $btnFiltrar.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Configuracion/ListarHistorialPrecio', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                FechaInicioStr: fechaInicioStr || null,
                FechaFinStr: fechaFinStr || null
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'No tiene permisos para ver el historial de precios.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const res = await response.json();

        if (!res || !res.Estado) {
            Toast.fire({
                icon: res?.Valor || 'warning',
                title: res?.Mensaje || 'No fue posible cargar el historial de precios.'
            });
            return;
        }

        tablaHistorial.clear().rows.add(res.Data || []).draw();
    } catch (err) {
        console.error('Error al listar historial de precios:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar el historial.' });
    } finally {
        $card.LoadingOverlay('hide');
        $btnFiltrar.prop('disabled', false);
    }
}

async function registrarNuevoPrecio() {
    const precioCompraRaw = $('#txtPrecioCompra').val().trim();
    const precioBolsaRaw = $('#txtPrecioBolsa').val().trim();
    const observacion = $('#txtObservacionPrecio').val().trim();

    const precioCompra = parseFloat(precioCompraRaw);
    const precioBolsa = precioBolsaRaw !== '' ? parseFloat(precioBolsaRaw) : null;

    if (isNaN(precioCompra) || precioCompra <= 0) {
        Toast.fire({ icon: 'warning', title: 'Ingrese un precio de compra por gramo válido mayor a 0.' });
        $('#txtPrecioCompra').trigger('focus');
        return;
    }

    if (precioBolsa !== null && (isNaN(precioBolsa) || precioBolsa <= 0)) {
        Toast.fire({ icon: 'warning', title: 'La referencia de bolsa debe ser mayor a 0 o dejarse vacía.' });
        $('#txtPrecioBolsa').trigger('focus');
        return;
    }

    const confirmacion = await Swal.fire({
        title: '¿Activar nuevo precio del oro?',
        html: `El nuevo precio vigente será <strong>Bs ${formatearBs(precioCompra)} / gramo</strong>.<br><small>Este valor se aplicará a las nuevas compras de oro.</small>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#0d6efd',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, activar precio',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const $btn = $('#btnGuardarPrecio');
    const $form = $('#frmPrecioOro');

    $btn.prop('disabled', true);
    $form.LoadingOverlay('show');

    try {
        const response = await fetch('/Configuracion/RegistrarPrecio', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                PrecioCompraGramo: precioCompra,
                PrecioReferenciaBolsa: precioBolsa,
                Observacion: observacion || null
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'No tiene permisos para actualizar el precio del oro.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const res = await response.json();

        if (!res || !res.Estado) {
            Toast.fire({
                icon: res?.Valor || 'warning',
                title: res?.Mensaje || 'No fue posible registrar el precio.'
            });
            return;
        }

        Toast.fire({ icon: 'success', title: res.Mensaje || 'Precio actualizado correctamente.' });

        $('#frmPrecioOro')[0].reset();
        await Promise.all([cargarPrecioVigente(), listarHistorial()]);
    } catch (err) {
        console.error('Error al registrar precio del oro:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error de comunicación con el servidor.' });
    } finally {
        $form.LoadingOverlay('hide');
        $btn.prop('disabled', false);
    }
}