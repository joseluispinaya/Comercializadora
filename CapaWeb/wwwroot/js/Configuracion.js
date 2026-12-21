

const DEFAULT_LOGO = '/imagenLogo/no-image.png';
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB
const EXTENSIONES_PERMITIDAS = ['.png', '.jpg', '.jpeg', '.webp'];

let logoActualServidor = DEFAULT_LOGO;

$(function () {
    // Respaldo si el logo guardado no existiera físicamente en disco
    $('#previewLogo').on('error', function () {
        if ($(this).attr('src') !== DEFAULT_LOGO) {
            $(this).attr('src', DEFAULT_LOGO);
        }
    });

    // Previsualización del logotipo (Diseño 1)
    $('#fileLogo').on('change', function () {
        const file = this.files && this.files[0];
        if (!file) return;

        if (!esExtensionValida(file.name)) {
            Toast.fire({ icon: 'warning', title: 'Formato no permitido. Use PNG, JPG, JPEG o WEBP.' });
            limpiarSeleccionLogo();
            return;
        }

        if (file.size > MAX_LOGO_BYTES) {
            Toast.fire({ icon: 'warning', title: 'La imagen supera el tamaño máximo de 2 MB.' });
            limpiarSeleccionLogo();
            return;
        }

        const reader = new FileReader();
        reader.onload = function (e) {
            $('#previewLogo').attr('src', e.target.result);
            $('#logoFileName').text(file.name);
            $('#logoFileSize').text(formatFileSize(file.size));
            $('#logoMetaBox').removeClass('d-none');
        };
        reader.readAsDataURL(file);
    });

    $('#btnCancelarLogo').on('click', function () {
        limpiarSeleccionLogo();
    });

    $('#btnRecargarConfig').on('click', function () {
        cargarConfiguracion();
    });

    $('#frmConfiguracion').on('submit', function (e) {
        e.preventDefault();
        guardarConfiguracion();
    });

    cargarConfiguracion();
});

function formatFileSize(bytes) {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    if (bytes < k * k) {
        return (bytes / k).toFixed(1) + ' KB';
    }
    return (bytes / (k * k)).toFixed(2) + ' MB';
}

function esExtensionValida(nombreArchivo) {
    const idx = (nombreArchivo || '').lastIndexOf('.');
    if (idx < 0) return false;
    const ext = nombreArchivo.substring(idx).toLowerCase();
    return EXTENSIONES_PERMITIDAS.includes(ext);
}

function limpiarSeleccionLogo() {
    $('#fileLogo').val('');
    $('#previewLogo').attr('src', logoActualServidor);
    $('#logoMetaBox').addClass('d-none');
    $('#logoFileName').text('');
    $('#logoFileSize').text('');
}

async function cargarConfiguracion() {
    const $form = $('#frmConfiguracion');
    $form.LoadingOverlay('show');

    try {
        const response = await fetch('/Configuracion/Obtener', {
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
            Toast.fire({
                icon: res?.Valor || 'warning',
                title: res?.Mensaje || 'No se pudo cargar la configuración.'
            });
            return;
        }

        const data = res.Data;
        $('#txtNombreComercial').val(data.NombreComercial || '');
        $('#txtPropietario').val(data.Propietario || '');
        $('#txtNit').val(data.Nit || '');
        $('#txtTelefono').val(data.Telefono || '');
        $('#txtCiudad').val(data.Ciudad || 'Riberalta - Beni');
        $('#txtDireccion').val(data.Direccion || '');
        $('#txtMonedaNombre').val(data.MonedaNombre || 'Bolivianos');
        $('#txtMonedaSimbolo').val(data.MonedaSimbolo || 'Bs');

        $('#lblUsuarioActualizacion').text(data.UsuarioActualizacion || 'Sistema');
        $('#lblUltimaActualizacion').text(data.FechaActualizacionLocal || '--');

        logoActualServidor = data.LogoMostrar || DEFAULT_LOGO;
        limpiarSeleccionLogo();
    } catch (err) {
        console.error('Error al cargar configuración:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar los datos.' });
    } finally {
        $form.LoadingOverlay('hide');
    }
}

async function guardarConfiguracion() {
    const nombreComercial = $('#txtNombreComercial').val().trim();
    if (!nombreComercial) {
        Toast.fire({ icon: 'warning', title: 'El nombre comercial es obligatorio.' });
        $('#txtNombreComercial').trigger('focus');
        return;
    }

    const formData = new FormData();
    formData.append('NombreComercial', nombreComercial);
    formData.append('Propietario', $('#txtPropietario').val().trim());
    formData.append('Nit', $('#txtNit').val().trim());
    formData.append('Telefono', $('#txtTelefono').val().trim());
    formData.append('Ciudad', $('#txtCiudad').val().trim());
    formData.append('Direccion', $('#txtDireccion').val().trim());
    formData.append('MonedaNombre', $('#txtMonedaNombre').val().trim());
    formData.append('MonedaSimbolo', $('#txtMonedaSimbolo').val().trim());

    const fileInput = document.getElementById('fileLogo');
    if (fileInput.files && fileInput.files.length > 0) {
        formData.append('archivoLogo', fileInput.files[0]);
    }

    const $btnGuardar = $('#btnGuardarConfig');
    const $form = $('#frmConfiguracion');

    $btnGuardar.prop('disabled', true);
    $form.LoadingOverlay('show');

    try {
        const response = await fetch('/Configuracion/Guardar', {
            method: 'POST',
            headers: { 'Accept': 'application/json' },
            body: formData
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'No tiene permisos para modificar la configuración.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const res = await response.json();

        if (!res || !res.Estado) {
            Toast.fire({
                icon: res?.Valor || 'warning',
                title: res?.Mensaje || 'No fue posible guardar la configuración.'
            });
            return;
        }

        Toast.fire({ icon: 'success', title: res.Mensaje || 'Configuración guardada correctamente.' });
        await cargarConfiguracion();
    } catch (err) {
        console.error('Error al guardar configuración:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error de comunicación con el servidor.' });
    } finally {
        $form.LoadingOverlay('hide');
        $btnGuardar.prop('disabled', false);
    }
}