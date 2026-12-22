
let tablaData = null;
let idEditar = 0;

$(function () {
    inicializarTablaEmpresas();
    listarEmpresas();

    // Foco exacto al terminar la animación de apertura del modal
    $('#modalEmpresa').on('shown.bs.modal', function () {
        if (idEditar === 0) { $('#txtRazonSocial').trigger('focus'); }
    });
});

function inicializarTablaEmpresas() {
    tablaData = $('#tbData').DataTable({
        responsive: true,
        autoWidth: false,
        ordering: false,
        pageLength: 10,
        language: {
            url: '/assets/plugins/datatables.net/es-ES.json',
            emptyTable: 'No existen empresas registradas.',
            zeroRecords: 'No se encontraron coincidencias.'
        },
        columns: [
            {
                data: null,
                render: function (data, type, row) {
                    const razon = row.RazonSocial || '';
                    const nit = (row.Nit || '').trim();

                    if (type !== 'display') {
                        return `${razon} ${nit}`;
                    }

                    const iconClass = row.Activo
                        ? 'bg-success-subtle text-success'
                        : 'bg-secondary-subtle text-body-secondary';

                    const nitHtml = nit
                        ? `<div class="small text-body-secondary text-nowrap">
                               <i class="fas fa-id-badge me-1 opacity-75"></i>NIT: <span class="font-monospace">${escaparHtml(nit)}</span>
                           </div>`
                        : `<div class="small text-body-secondary fst-italic">Sin NIT registrado</div>`;

                    return `
                        <div class="d-flex align-items-center gap-3">
                            <span class="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0 ${iconClass}"
                                  style="width: 38px; height: 38px;">
                                <i class="fas fa-building"></i>
                            </span>
                            <div class="min-w-0">
                                <div class="fw-semibold text-truncate">${escaparHtml(razon)}</div>
                                ${nitHtml}
                            </div>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const contacto = (row.ContactoNombre || '').trim();
                    const tel = (row.Telefono || '').trim();

                    if (type !== 'display') {
                        return `${contacto} ${tel}`;
                    }

                    const contactoHtml = contacto
                        ? `<span class="fw-semibold text-truncate" style="max-width: 200px;" title="${escaparHtml(contacto)}">
                               <i class="fas fa-user-tie text-success me-1"></i>${escaparHtml(contacto)}
                           </span>`
                        : `<span class="small text-body-secondary fst-italic">Sin contacto</span>`;

                    const telHtml = tel
                        ? `<span class="small text-body-secondary text-nowrap">
                               <i class="fas fa-phone me-1 opacity-75"></i>${escaparHtml(tel)}
                           </span>`
                        : `<span class="small text-body-secondary fst-italic">Sin teléfono</span>`;

                    return `<div class="d-flex flex-column gap-1">${contactoHtml}${telHtml}</div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const dir = (row.Direccion || '').trim();
                    const fecha = (row.FechaCreacionLocal || '').trim();

                    if (type !== 'display') {
                        return `${dir} ${fecha}`;
                    }

                    const dirHtml = dir
                        ? `<span class="text-truncate" style="max-width: 240px;" title="${escaparHtml(dir)}">
                               <i class="fas fa-map-marker-alt text-success me-1 opacity-75"></i>${escaparHtml(dir)}
                           </span>`
                        : `<span class="small text-body-secondary fst-italic">Sin dirección registrada</span>`;

                    return `
                        <div class="d-flex flex-column gap-1">
                            ${dirHtml}
                            <span class="small text-body-secondary text-nowrap">
                                <i class="far fa-calendar-alt me-1 opacity-75"></i>${escaparHtml(fecha || '--')}
                            </span>
                        </div>`;
                }
            },
            {
                data: 'Activo',
                className: 'text-center',
                render: function (data, type) {
                    if (type !== 'display') return data ? 'Activa' : 'Inactiva';

                    return data
                        ? '<span class="badge rounded-pill text-bg-success px-3 py-1 text-nowrap"><i class="fas fa-check-circle me-1"></i>Activa</span>'
                        : '<span class="badge rounded-pill text-bg-danger px-3 py-1 text-nowrap"><i class="fas fa-ban me-1"></i>Inactiva</span>';
                }
            },
            {
                data: null,
                orderable: false,
                searchable: false,
                className: 'text-center',
                render: function () {
                    return `
                        <button type="button" class="btn btn-outline-success btn-sm rounded-pill px-3 btn-editar" title="Editar empresa">
                            <i class="fas fa-pen me-1"></i>Editar
                        </button>`;
                }
            }
        ]
    });
}

async function listarEmpresas() {
    const $card = $('#cardEmpresas');
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Empresas/Listar', {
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

        if (!resp || !resp.Estado) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No fue posible listar las empresas.'
            });
            return;
        }

        const lista = resp.Data || [];
        const total = lista.length;
        const activas = lista.filter(x => x.Activo).length;

        $('#lblTotalEmpresas').text(total);
        $('#lblActivasEmpresas').text(activas);

        tablaData.clear().rows.add(lista).draw();
    } catch (err) {
        console.error('Error al listar empresas:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar las empresas.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}

function limpiarFormulario() {
    $('#modalEmpresa').find('.model').val('');
}

function abrirModalEmpresa(empresa) {
    limpiarFormulario();

    if (!empresa) {
        idEditar = 0;
        $('#modalEmpresaLabel').html('<i class="fas fa-building me-2"></i>Registrar Empresa');
        $('#chkActivoEmpresa').prop('checked', true);
        $('#divEstadoEmpresa').addClass('d-none');
    } else {
        idEditar = empresa.IdEmpresa;
        $('#modalEmpresaLabel').html('<i class="fas fa-edit me-2"></i>Editar Empresa');

        $('#txtRazonSocial').val(empresa.RazonSocial || '');
        $('#txtNitEmpresa').val(empresa.Nit || '');
        $('#txtContactoEmpresa').val(empresa.ContactoNombre || '');
        $('#txtTelefonoEmpresa').val(empresa.Telefono || '');
        $('#txtDireccionEmpresa').val(empresa.Direccion || '');
        $('#chkActivoEmpresa').prop('checked', !!empresa.Activo);
        $('#divEstadoEmpresa').removeClass('d-none');
    }

    $('#modalEmpresa').modal('show');
}

// Abrir modal para nuevo registro
$('#addEmpresaBtn').on('click', function () {
    abrirModalEmpresa(null);
});

// Abrir modal para editar
$('#tbData tbody').on('click', '.btn-editar', function () {
    let fila = $(this).closest('tr');
    if (fila.hasClass('child')) {
        fila = fila.prev();
    }

    const data = tablaData.row(fila).data();
    if (!data) return;

    abrirModalEmpresa(data);
});

// Guardar / Editar (soporta clic en botón o tecla Enter)
$('#frmEmpresa').on('submit', async function (e) {
    e.preventDefault();

    // Validar campos obligatorios con .model[data-obligatorio="1"]
    let campoInvalido = null;
    $('#modalEmpresa').find('.model[data-obligatorio="1"]').each(function () {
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
        IdEmpresa: idEditar,
        RazonSocial: $('#txtRazonSocial').val().trim(),
        Nit: $('#txtNitEmpresa').val().trim() || null,
        ContactoNombre: $('#txtContactoEmpresa').val().trim() || null,
        Telefono: $('#txtTelefonoEmpresa').val().trim() || null,
        Direccion: $('#txtDireccionEmpresa').val().trim() || null,
        Activo: idEditar === 0 ? true : $('#chkActivoEmpresa').is(':checked')
    };

    const $btnGuardar = $('#btnGuardarCambios');
    const $modalContent = $('#modalEmpresa').find('div.modal-content');

    $btnGuardar.prop('disabled', true);
    $modalContent.LoadingOverlay('show');

    try {
        const response = await fetch('/Empresas/Guardar', {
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
            $('#modalEmpresa').modal('hide');
            await listarEmpresas();
        }
    } catch (err) {
        console.error('Error al guardar empresa:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al guardar la empresa.' });
    } finally {
        $btnGuardar.prop('disabled', false);
        $modalContent.LoadingOverlay('hide');
    }
});

// fin empresa