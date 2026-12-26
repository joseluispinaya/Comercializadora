
let tablaData = null;
let idEditar = 0;


function obtenerIniciales(nombres, apellidos) {
    const n = (nombres || '').trim().charAt(0).toUpperCase();
    const a = (apellidos || '').trim().charAt(0).toUpperCase();
    return (n + a) || 'U';
}

$(function () {
    cargarRoles();
    inicializarTablaUsuarios();
});

function limpiarFormularioModal() {
    $('#modalUsuario').find('.model').val('');
    $('#cboRol').val('');
    $('#chkActivo').prop('checked', true);
}

function inicializarTablaUsuarios() {
    tablaData = $('#tbData').DataTable({
        responsive: true,
        processing: true,
        ajax: {
            url: '/Usuarios/ListaUsuarios',
            type: 'GET',
            dataType: 'json',
            dataSrc: function (json) {
                if (!json || !json.Estado) {
                    Toast.fire({
                        icon: json?.Valor || 'warning',
                        title: json?.Mensaje || 'No se pudo listar los usuarios.'
                    });
                    return [];
                }

                const lista = json.Data || [];
                const activos = lista.filter(u => u.Activo).length;

                $('#lblTotalUsuarios').text(lista.length);
                $('#lblActivosUsuarios').text(activos);

                return lista;
            },
            error: function (xhr) {
                if (xhr.status === 401) {
                    manejarSesionExpirada();
                    return;
                }
                if (xhr.status === 403) {
                    Toast.fire({ icon: 'warning', title: 'No tiene permisos para ver esta sección.' });
                    return;
                }
                Toast.fire({ icon: 'error', title: 'Error al cargar el listado de usuarios.' });
            }
        },
        columns: [
            {
                title: 'Usuarios', // <--- Genera el <th>Usuario</th>
                data: null,
                render: function (data, type, row) {
                    // Si DataTables pide el dato para buscar o ordenar, devolvemos texto limpio
                    if (type !== 'display') {
                        return `${row.Nombres || ''} ${row.Apellidos || ''}`;
                    }

                    const iniciales = escaparHtml(obtenerIniciales(row.Nombres, row.Apellidos));
                    const nombreCompleto = escaparHtml(`${row.Nombres || ''} ${row.Apellidos || ''}`.trim());
                    const fecha = escaparHtml(row.FechaCreacionLocal || 'Sin fecha');

                    return `
                        <div class="d-flex align-items-center gap-3">
                            <span class="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0 bg-primary-subtle text-primary fw-bold small"
                                  style="width: 38px; height: 38px;">
                                ${iniciales}
                            </span>
                            <div class="min-w-0">
                                <div class="fw-semibold">${nombreCompleto}</div>
                                <div class="small text-body-secondary">
                                    <i class="far fa-calendar-alt me-1 opacity-75"></i>Alta: ${fecha}
                                </div>
                            </div>
                        </div>`;
                }
            },
            {
                title: 'Rol Asg.', // <--- Genera el <th>Rol</th>
                data: 'NombreRol',
                render: function (data, type, row) {
                    if (type !== 'display') return data;

                    const esAdmin = row.IdRol === 1;
                    const badgeClass = esAdmin ? 'text-bg-primary' : 'text-bg-info';
                    const icono = esAdmin ? 'fa-user-shield' : 'fa-user-tie';
                    return `<span class="badge ${badgeClass} bg-opacity-75 px-2 py-1"><i class="fas ${icono} me-1"></i>${escaparHtml(data)}</span>`;
                }
            },
            {
                title: 'Correo / Nro C.I.', // <--- Genera el <th>Correo / Nro C.I.</th>
                data: null,
                render: function (data, type, row) {
                    // Permite que el buscador de DataTables encuentre tanto por correo como por CI
                    if (type !== 'display') {
                        return `${row.Correo || ''} ${row.NroCi || ''}`;
                    }

                    const correo = escaparHtml(row.Correo || '-');
                    const ci = escaparHtml(row.NroCi || '-');

                    return `
                        <div class="d-flex flex-column gap-1">
                            <span class="fw-semibold">
                                <i class="fas fa-envelope text-primary me-1"></i>${correo}
                            </span>
                            <span class="small text-body-secondary">
                                <i class="fas fa-id-card me-1"></i>CI: ${ci}
                            </span>
                        </div>`;
                }
            },
            {
                title: 'Estado', // <--- Genera el <th>Estado</th>
                data: 'Activo',
                className: 'text-center',
                render: function (data, type) {
                    if (type !== 'display') return data ? 'Activo' : 'Inactivo';

                    return data
                        ? '<span class="badge rounded-pill text-bg-success px-3 py-1"><i class="fas fa-check me-1"></i>Activo</span>'
                        : '<span class="badge rounded-pill text-bg-danger px-3 py-1"><i class="fas fa-ban me-1"></i>Inactivo</span>';
                }
            },
            {
                title: 'Acciones', // <--- Genera el <th>Acciones</th>
                data: null,
                orderable: false,
                searchable: false,
                className: 'text-center',
                render: function () {
                    return `
                        <div class="d-inline-flex align-items-center justify-content-center gap-1">
                            <button type="button" class="btn btn-outline-primary btn-circle btn-circle-sm btn-editar" title="Editar usuario">
                                <i class="fas fa-pen"></i>
                            </button>
                            <button type="button" class="btn btn-outline-danger btn-circle btn-circle-sm btn-restablecer" title="Restablecer contraseña">
                                <i class="fas fa-shield-alt"></i>
                            </button>
                        </div>`;
                }
            }
        ],
        order: [],
        language: {
            url: '/assets/plugins/datatables.net/es-ES.json'
        }
    });
}

async function cargarRoles() {
    const $cboRol = $('#cboRol');
    $cboRol.prop('disabled', true).html('<option value="">Cargando roles...</option>');

    try {
        const response = await fetch('/Usuarios/ListaRoles', { method: 'GET' });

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
                title: resp?.Mensaje || 'No se pudo cargar la lista de roles.'
            });
            $cboRol.html('<option value="">Error al cargar roles</option>');
            return;
        }

        const roles = resp.Data || [];
        let html = '<option value="">-- Seleccione un rol --</option>';
        roles.forEach(item => {
            html += `<option value="${item.IdRol}">${escaparHtml(item.NombreRol)}</option>`;
        });

        $cboRol.html(html).prop('disabled', false);
    } catch (err) {
        console.error('Error al cargar roles:', err);
        $cboRol.html('<option value="">Error de conexión</option>');
        Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar roles.' });
    }
}

// Abrir modal para nuevo registro
$('#addUserBtn').on('click', function () {
    idEditar = 0;
    limpiarFormularioModal();
    $('#modalUsuarioLabel').html('<i class="fas fa-user-plus me-2"></i>Registrar Usuario');
    $('#lblPasswordInfo').removeClass('d-none');

    $('#modalUsuario').modal('show');
    // setTimeout(() => $('#txtNombres').trigger('focus'), 450);
});

// Abrir modal para editar
$('#tbData tbody').on('click', '.btn-editar', function () {
    let fila = $(this).closest('tr');
    if (fila.hasClass('child')) {
        fila = fila.prev();
    }

    const data = tablaData.row(fila).data();
    if (!data) return;

    idEditar = data.IdUsuario;
    $('#txtNombres').val(data.Nombres || '');
    $('#txtApellidos').val(data.Apellidos || '');
    $('#txtNroCi').val(data.NroCi || '');
    $('#txtCorreo').val(data.Correo || '');
    $('#cboRol').val(String(data.IdRol));
    $('#chkActivo').prop('checked', Boolean(data.Activo));

    $('#modalUsuarioLabel').html('<i class="fas fa-user-edit me-2"></i>Editar Usuario');
    $('#lblPasswordInfo').addClass('d-none');

    $('#modalUsuario').modal('show');
});

$('#tbData tbody').on('click', '.btn-restablecer', function () {
    let fila = $(this).closest('tr');
    if (fila.hasClass('child')) {
        fila = fila.prev();
    }
    const data = tablaData.row(fila).data();
    if (data) {
        restablecerClaveDefault(data);
    }
});

async function restablecerClaveDefault(data) {
    if (!data.Activo) {
        await Swal.fire({
            title: 'No se puede Restablecer',
            html: `El usuario <strong>${escaparHtml(data.NombreCompleto)}</strong> no puede restablecer su contraseña porque no está activo.`,
            icon: 'warning',
            confirmButtonText: 'Entendido'
        });
        return;
    }

    const correo = escaparHtml(data.Correo || '-');
    const nombreCompleto = escaparHtml(data.NombreCompleto || '-');
    const nroCi = escaparHtml(data.NroCi || '-');
    const confirmacion = await Swal.fire({
        title: '¿Confirmar restablecimiento de contraseña?',
        html: `
            <div class="text-start p-2">
                <p class="mb-2">La contraseña por defecto sera <b>${nroCi}</b> del usuario:</p>
                <ul class="list-unstyled mb-0">
                    <li><i class="fas fa-user text-success me-2"></i>Usuario: ${nombreCompleto}</li>
                    <li><i class="fas fa-id-card text-success me-2"></i>Nro. CI: ${nroCi}</li>
                    <li><i class="fas fa-envelope text-success me-2"></i>Correo: ${correo}</li>
                </ul>
            </div>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, restablecer contraseña',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const $card = $('#cardListaUser');
    $card.LoadingOverlay('show');

    try {
        const response = await fetch(`/Usuarios/RestablecerClave?correo=${encodeURIComponent(data.Correo)}`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'No tiene permisos para restablecer la contraseña.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();

        if (!resp || !resp.Estado) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No fue posible restablecer la contraseña.'
            });
            return;
        }

        Toast.fire({
            icon: 'success',
            title: resp.Mensaje || 'Contraseña restablecida correctamente.'
        });
    } catch (err) {
        console.error('Error al restablecer contraseña:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error de comunicación con el servidor.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}

// Guardar / Editar usuario (clic o tecla Enter)
$('#frmUsuario').on('submit', async function (e) {
    e.preventDefault();

    // Validar campos obligatorios dinámicamente
    let campoInvalido = null;
    $('#modalUsuario').find('.model[data-obligatorio="1"]').each(function () {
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

    const correo = $('#txtCorreo').val().trim();
    const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regexCorreo.test(correo)) {
        Toast.fire({ icon: 'warning', title: 'Ingrese un correo electrónico válido.' });
        $('#txtCorreo').trigger('focus');
        return;
    }

    const objeto = {
        IdUsuario: idEditar,
        IdRol: parseInt($('#cboRol').val(), 10),
        Nombres: $('#txtNombres').val().trim(),
        Apellidos: $('#txtApellidos').val().trim(),
        NroCi: $('#txtNroCi').val().trim(),
        Correo: correo,
        Activo: $('#chkActivo').is(':checked')
    };

    const $btnGuardar = $('#btnGuardarCambios');
    const $modalContent = $('#modalUsuario').find('div.modal-content');

    $btnGuardar.prop('disabled', true);
    $modalContent.LoadingOverlay('show');

    try {
        const response = await fetch('/Usuarios/GuardarOrEditUsuario', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
            body: JSON.stringify(objeto)
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'No tiene permisos para guardar usuarios.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        Toast.fire({
            icon: resp.Valor || (resp.Estado ? 'success' : 'warning'),
            title: resp.Mensaje || 'Proceso finalizado.'
        });

        if (resp.Estado) {
            $('#modalUsuario').modal('hide');
            if (tablaData) {
                tablaData.ajax.reload(null, false);
            }
            idEditar = 0;
        }
    } catch (err) {
        console.error('Error al guardar usuario:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación con el servidor.' });
    } finally {
        $btnGuardar.prop('disabled', false);
        $modalContent.LoadingOverlay('hide');
    }
});

$('#modalUsuario').on('hidden.bs.modal', function () {
    limpiarFormularioModal();
    idEditar = 0;
    $('#modalUsuarioLabel').html('<i class="fas fa-user-plus me-2"></i>Registrar Usuario');
    $('#lblPasswordInfo').removeClass('d-none');
});

// fin del script de gestión de usuarios