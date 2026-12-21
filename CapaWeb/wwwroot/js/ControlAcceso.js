

let tablaData = null;
let pickerInicio = null;
let pickerFin = null;

function escaparHtml(texto) {
    return $('<div>').text(texto ?? '').html();
}

function obtenerIniciales(nombreCompleto) {
    const partes = (nombreCompleto || '').trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'U';
    if (partes.length === 1) return partes[0].charAt(0).toUpperCase();
    return (partes[0].charAt(0) + partes[partes.length - 1].charAt(0)).toUpperCase();
}

function manejarSesionExpirada() {
    Toast.fire({ icon: 'warning', title: 'Su sesión ha expirado. Redirigiendo al inicio de sesión...' });
    setTimeout(() => window.location.replace('/Auth/Login'), 1500);
}

function parsearFechaDMY(fechaStr) {
    if (!fechaStr) return null;
    const partes = fechaStr.trim().split('/');
    if (partes.length !== 3) return null;
    const fecha = new Date(
        parseInt(partes[2], 10),
        parseInt(partes[1], 10) - 1,
        parseInt(partes[0], 10)
    );
    return isNaN(fecha.getTime()) ? null : fecha;
}

$(function () {
    // 1. Inicializar Flatpickr (fechas hasta hoy)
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

    // 2. Inicializar DataTable vacío
    inicializarTabla();

    // 3. Cargar usuarios y consulta inicial del día
    cargarUsuarios();
    listarControlAcceso();

    // 4. Eventos
    $('#btnBuscar').on('click', function () {
        listarControlAcceso();
    });

    $('#cboUsuario').on('change', function () {
        listarControlAcceso();
    });

    $('#btnLimpiar').on('click', function () {
        $('#cboUsuario').val('0');
        if (pickerInicio) pickerInicio.setDate('today', true);
        if (pickerFin) pickerFin.setDate('today', true);
        listarControlAcceso();
    });
});

function inicializarTabla() {
    tablaData = $('#tbData').DataTable({
        responsive: true,
        autoWidth: false,
        ordering: false, // Respeta el ORDER BY FechaHoraAcceso DESC de SQL
        pageLength: 10,
        language: {
            url: '/assets/plugins/datatables.net/es-ES.json',
            emptyTable: 'No se encontraron registros de acceso con los filtros seleccionados.',
            zeroRecords: 'No se encontraron coincidencias.'
        },
        columns: [
            {
                data: 'Usuario',
                render: function (data, type, row) {
                    if (type !== 'display') {
                        return `${data || ''} ${row.IdAcceso || ''}`;
                    }

                    const iniciales = escaparHtml(obtenerIniciales(data));
                    const nombre = escaparHtml(data || 'Usuario desconocido');
                    const avatarClass = row.Exitoso
                        ? 'bg-success-subtle text-success'
                        : 'bg-danger-subtle text-danger';

                    return `
                        <div class="d-flex align-items-center gap-2">
                            <span class="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0 fw-bold ${avatarClass}"
                                  style="width: 34px; height: 34px; font-size: 0.78rem;">
                                ${iniciales}
                            </span>
                            <div class="min-w-0">
                                <div class="fw-semibold text-truncate">${nombre}</div>
                                <div class="small text-body-secondary" style="font-size: 0.72rem;">
                                    ID Acceso #${row.IdAcceso}
                                </div>
                            </div>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const rol = row.NombreRol || 'Sin rol';
                    const ip = (row.DireccionIP || '').trim();

                    // Permite filtrar en DataTables tanto por Rol como por Dirección IP
                    if (type !== 'display') {
                        return `${rol} ${ip}`;
                    }

                    const esResponsable = rol.toLowerCase().includes('responsable') || rol.toLowerCase().includes('admin');
                    const badgeClass = esResponsable ? 'text-bg-primary' : 'text-bg-info';
                    const icono = esResponsable ? 'fa-user-shield' : 'fa-user-tie';
                    const ipHtml = ip
                        ? `<span class="small text-body-secondary font-monospace text-nowrap">
                               <i class="fas fa-network-wired me-1 opacity-75"></i>${escaparHtml(ip)}
                           </span>`
                        : `<span class="small text-body-secondary fst-italic text-nowrap">
                               <i class="fas fa-network-wired me-1 opacity-50"></i>IP no registrada
                           </span>`;

                    return `
                        <div class="d-flex flex-column align-items-start gap-1">
                            <span class="badge ${badgeClass} bg-opacity-75 px-2 py-1 text-nowrap">
                                <i class="fas ${icono} me-1"></i>${escaparHtml(rol)}
                            </span>
                            ${ipHtml}
                        </div>`;
                }
            },
            {
                data: 'FechaHoraLocal',
                render: function (data, type) {
                    const texto = (data || '').trim();
                    if (type !== 'display') return texto;

                    if (!texto) {
                        return '<span class="text-body-secondary small">Sin registro</span>';
                    }

                    const espacioIdx = texto.indexOf(' ');
                    if (espacioIdx > 0) {
                        const fecha = escaparHtml(texto.substring(0, espacioIdx));
                        const hora = escaparHtml(texto.substring(espacioIdx + 1));
                        return `
                            <div class="d-flex flex-column">
                                <span class="fw-semibold text-nowrap">
                                    <i class="far fa-calendar-alt text-primary me-1"></i>${fecha}
                                </span>
                                <span class="small text-body-secondary text-nowrap">
                                    <i class="far fa-clock me-1"></i>${hora}
                                </span>
                            </div>`;
                    }

                    return `
                        <span class="fw-semibold text-nowrap">
                            <i class="far fa-clock text-primary me-1"></i>${escaparHtml(texto)}
                        </span>`;
                }
            },
            {
                data: 'Exitoso',
                className: 'text-center',
                render: function (data, type) {
                    if (type !== 'display') return data ? 'Exitoso' : 'Fallido';

                    return data
                        ? '<span class="badge rounded-pill text-bg-success px-3 py-1 text-nowrap"><i class="fas fa-check-circle me-1"></i>Exitoso</span>'
                        : '<span class="badge rounded-pill text-bg-danger px-3 py-1 text-nowrap"><i class="fas fa-times-circle me-1"></i>Fallido</span>';
                }
            }
        ]
    });
}

async function cargarUsuarios() {
    const $cboUsuario = $('#cboUsuario');
    $cboUsuario.prop('disabled', true).html('<option value="0">Cargando usuarios...</option>');

    try {
        const response = await fetch('/Usuarios/ListaUsuarios', {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'No tiene permisos para ver esta sección.' });
            $cboUsuario.html('<option value="0">Sin permisos</option>');
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();

        if (!resp || !resp.Estado) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No se pudo cargar la lista de usuarios.'
            });
            $cboUsuario.html('<option value="0">Error al cargar usuarios</option>');
            return;
        }

        const usuarios = resp.Data || [];
        let html = '<option value="0">Todos los usuarios</option>';
        usuarios.forEach(item => {
            html += `<option value="${item.IdUsuario}">${escaparHtml(item.Nombres)} ${escaparHtml(item.Apellidos)}</option>`;
        });

        $cboUsuario.html(html).prop('disabled', false);
    } catch (err) {
        console.error('Error al cargar usuarios:', err);
        $cboUsuario.html('<option value="0">Error de conexión</option>');
        Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar usuarios.' });
    }
}

async function listarControlAcceso() {
    const idUsuario = parseInt($('#cboUsuario').val(), 10) || 0;
    const fechaInicioStr = $('#txtFechaInicio').val().trim();
    const fechaFinStr = $('#txtFechaFin').val().trim();

    const dtIni = parsearFechaDMY(fechaInicioStr);
    const dtFin = parsearFechaDMY(fechaFinStr);

    if (dtIni && dtFin && dtIni > dtFin) {
        Toast.fire({ icon: 'warning', title: 'La fecha de inicio no puede ser mayor que la fecha de fin.' });
        return;
    }

    const $btnBuscar = $('#btnBuscar');
    const $cardTabla = $('#tbData').closest('.card');

    $btnBuscar.prop('disabled', true);
    $cardTabla.LoadingOverlay('show');

    try {
        const response = await fetch('/Usuarios/ListarControlAcceso', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                FechaInicioStr: fechaInicioStr || null,
                FechaFinStr: fechaFinStr || null,
                IdUsuario: idUsuario
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'No tiene permisos para consultar el control de accesos.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const res = await response.json();

        if (!res || !res.Estado) {
            Toast.fire({
                icon: res?.Valor || 'warning',
                title: res?.Mensaje || 'No fue posible cargar el historial.'
            });
            return;
        }

        const lista = res.Data || [];

        // Actualizar DataTable
        tablaData.clear().rows.add(lista).draw();

        // Actualizar contadores de la tarjeta Resumen
        const total = lista.length;
        const exitosos = lista.filter(x => x.Exitoso).length;
        const fallidos = total - exitosos;

        $('#lblTotalAccesos').text(total);
        $('#lblAccesosExitosos').text(exitosos);
        $('#lblAccesosFallidos').text(fallidos);
    } catch (err) {
        console.error('Error al listar control de acceso:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error de comunicación con el servidor.' });
    } finally {
        $cardTabla.LoadingOverlay('hide');
        $btnBuscar.prop('disabled', false);
    }
}

// fin cargarUsuarios