
let tablaData = null;
let idEditar = 0;

$(function () {
    inicializarTablaClientes();

    // Se dispara exactamente cuando termina la animación del modal y el focus trap de Bootstrap
    $('#modalCliente').on('shown.bs.modal', function () {
    // $('#txtNroCi').trigger('focus');
        if (idEditar === 0) { $('#txtNroCi').trigger('focus'); }
    });
});

function obtenerIniciales(nombreCompleto) {
    const partes = (nombreCompleto || '').trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'C';
    if (partes.length === 1) return partes[0].charAt(0).toUpperCase();
    return (partes[0].charAt(0) + partes[partes.length - 1].charAt(0)).toUpperCase();
}

function inicializarTablaClientes() {
    tablaData = $('#tbData').DataTable({
        responsive: true,
        // autoWidth: false,
        serverSide: true,
        processing: true,
        ordering: false,
        pageLength: 10,
        searchDelay: 400,
        ajax: async function (d, callback) {
            try {
                const response = await fetch('/Clientes/ListarPaginado', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json; charset=utf-8',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({
                        Omitir: d.start || 0,
                        TamanoPagina: d.length || 10,
                        Buscar: d.search?.value || ''
                    })
                });

                if (response.status === 401) {
                    manejarSesionExpirada();
                    callback({ draw: d.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    return;
                }

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const resp = await response.json();

                if (!resp || !resp.Estado || !resp.Data) {
                    Toast.fire({
                        icon: resp?.Valor || 'warning',
                        title: resp?.Mensaje || 'No fue posible listar los clientes.'
                    });
                    callback({ draw: d.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    return;
                }

                const total = resp.Data.TotalRegistros || 0;
                const filtrados = resp.Data.TotalFiltrados || 0;

                $('#lblTotalClientes').text(total);
                if (filtrados !== total) {
                    $('#lblFiltradosClientes').text(filtrados);
                    $('#badgeFiltrados').removeClass('d-none');
                } else {
                    $('#badgeFiltrados').addClass('d-none');
                }

                callback({
                    draw: d.draw,
                    recordsTotal: total,
                    recordsFiltered: filtrados,
                    data: resp.Data.Registros || []
                });
            } catch (err) {
                console.error('Error al listar clientes:', err);
                Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar los clientes.' });
                callback({ draw: d.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            }
        },
        columns: [
            {
                data: null,
                render: function (data) {
                    const nombre = `${data.Nombres || ''} ${data.Apellidos || ''}`.trim();
                    const iniciales = escaparHtml(obtenerIniciales(nombre));
                    const avatarClass = data.Activo
                        ? 'bg-primary-subtle text-primary'
                        : 'bg-secondary-subtle text-body-secondary';
                    const direccion = escaparHtml(data.Direccion || 'Sin dirección registrada');

                    return `
                        <div class="d-flex align-items-center gap-3">
                            <span class="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0 fw-bold ${avatarClass}"
                                  style="width: 38px; height: 38px; font-size: 0.82rem;">
                                ${iniciales}
                            </span>
                            <div class="min-w-0">
                                <div class="fw-semibold text-truncate">${escaparHtml(nombre)}</div>
                                <div class="small text-body-secondary text-truncate" style="max-width: 260px;" title="${direccion}">
                                    <i class="fas fa-map-marker-alt me-1 opacity-75"></i>${direccion}
                                </div>
                            </div>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data) {
                    const ci = escaparHtml(data.NroCi || '-');
                    const celular = escaparHtml(data.Celular || 'Sin celular');

                    return `
                        <div class="d-flex flex-column gap-1">
                            <span class="fw-semibold text-nowrap">
                                <i class="fas fa-id-card text-primary me-1"></i>${ci}
                            </span>
                            <span class="small text-body-secondary text-nowrap">
                                <i class="fas fa-mobile-alt me-1"></i>${celular}
                            </span>
                        </div>`;
                }
            },
            {
                data: 'FechaCreacionLocal',
                render: function (data) {
                    return `
                        <span class="small text-body-secondary text-nowrap">
                            <i class="far fa-calendar-alt me-1"></i>${escaparHtml(data || '--')}
                        </span>`;
                }
            },
            {
                data: 'Activo',
                className: 'text-center',
                render: function (data) {
                    return data
                        ? '<span class="badge rounded-pill text-bg-success px-3 py-1 text-nowrap"><i class="fas fa-check-circle me-1"></i>Activo</span>'
                        : '<span class="badge rounded-pill text-bg-danger px-3 py-1 text-nowrap"><i class="fas fa-ban me-1"></i>Inactivo</span>';
                }
            },
            {
                data: null,
                orderable: false,
                searchable: false,
                className: 'text-center',
                render: function () {
                    return `
                        <button type="button" class="btn btn-outline-primary btn-sm rounded-pill px-3 btn-editar" title="Editar cliente">
                            <i class="fas fa-pen me-1"></i>Editar
                        </button>`;
                }
            }
        ],
        language: {
            url: '/assets/plugins/datatables.net/es-ES.json',
            emptyTable: 'No existen clientes registrados.',
            zeroRecords: 'No se encontraron clientes con ese criterio.'
        }
    });
}

function limpiarFormulario() {
    $('#modalCliente').find('.model').val('');
}

function abrirModalCliente(cliente) {
    limpiarFormulario();

    if (!cliente) {
        idEditar = 0;
        $('#modalClienteLabel').html('<i class="fas fa-user-plus me-2"></i>Registrar Cliente');
        $('#chkActivoCliente').prop('checked', true);
        $('#divEstadoCliente').addClass('d-none');
    } else {
        idEditar = cliente.IdCliente;
        $('#modalClienteLabel').html('<i class="fas fa-user-edit me-2"></i>Editar Cliente');
        $('#txtNroCi').val(cliente.NroCi || '');
        $('#txtNombres').val(cliente.Nombres || '');
        $('#txtApellidos').val(cliente.Apellidos || '');
        $('#txtCelular').val(cliente.Celular || '');
        $('#txtDireccion').val(cliente.Direccion || '');
        $('#chkActivoCliente').prop('checked', !!cliente.Activo);
        $('#divEstadoCliente').removeClass('d-none');
    }

    $('#modalCliente').modal('show');
}

// Abrir modal para nuevo registro
$('#addClienteBtn').on('click', function () {
    abrirModalCliente(null);
});

// Abrir modal para editar
$('#tbData tbody').on('click', '.btn-editar', function () {
    let fila = $(this).closest('tr');
    if (fila.hasClass('child')) {
        fila = fila.prev();
    }

    const data = tablaData.row(fila).data();
    if (!data) return;

    abrirModalCliente(data);
});

// Guardar / Editar (soporta clic en botón o tecla Enter)
$('#frmCliente').on('submit', async function (e) {
    e.preventDefault();

    // Validar campos obligatorios con .model[data-obligatorio="1"]
    let campoInvalido = null;
    $('#modalCliente').find('.model[data-obligatorio="1"]').each(function () {
        if (!$(this).val() || $(this).val().toString().trim() === '') {
            campoInvalido = $(this);
            return false;
        }
    });

    if (campoInvalido) {
        const etiqueta = campoInvalido.data('label') || campoInvalido.attr('name');
        Toast.fire({ icon: 'warning', title: `Debe completar el campo: ${etiqueta}` });
        campoInvalido.trigger('focus');
        return;
    }

    const objeto = {
        IdCliente: idEditar,
        NroCi: $('#txtNroCi').val().trim(),
        Nombres: $('#txtNombres').val().trim(),
        Apellidos: $('#txtApellidos').val().trim(),
        Celular: $('#txtCelular').val().trim() || null,
        Direccion: $('#txtDireccion').val().trim() || null,
        Activo: idEditar === 0 ? true : $('#chkActivoCliente').is(':checked')
    };

    const $btnGuardar = $('#btnGuardarCambios');
    const $modalContent = $('#modalCliente').find('div.modal-content');

    $btnGuardar.prop('disabled', true);
    $modalContent.LoadingOverlay('show');

    try {
        const response = await fetch('/Clientes/Guardar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify(objeto)
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        Toast.fire({
            icon: resp.Valor || 'info',
            title: resp.Mensaje || 'Proceso finalizado.'
        });

        if (resp.Estado) {
            $('#modalCliente').modal('hide');
            if (tablaData) {
                tablaData.ajax.reload(null, idEditar === 0);
            }
        }
    } catch (err) {
        console.error('Error al guardar cliente:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al guardar el cliente.' });
    } finally {
        $btnGuardar.prop('disabled', false);
        $modalContent.LoadingOverlay('hide');
    }
});

// fin Guardar / Editar cliente