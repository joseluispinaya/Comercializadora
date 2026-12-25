
$(function () {
    cargarUsuario();
    // Mostrar / Ocultar contraseña (reutilizable para los 3 inputs)
    $('.btn-toggle-password').on('click', function () {
        const selector = $(this).data('target');
        const $input = $(selector);
        const $icono = $(this).find('i');

        if ($input.attr('type') === 'password') {
            $input.attr('type', 'text');
            $icono.removeClass('fa-eye').addClass('fa-eye-slash');
        } else {
            $input.attr('type', 'password');
            $icono.removeClass('fa-eye-slash').addClass('fa-eye');
        }
    });

    // Validación visual en vivo al escribir contraseñas
    $('#txtPasswordActual, #txtPasswordNueva, #txtPasswordRepetir').on('input', function () {
        actualizarFeedbackPassword();
    });

    // Limpiar formulario de contraseña
    $('#btnLimpiarPassword').on('click', function () {
        limpiarFormularioPassword();
    });

    // Envío de cambio de contraseña (solo validación por ahora)
    $('#frmCambiarPassword').on('submit', function (e) {
        e.preventDefault();

        const validacion = validarFormularioPassword();
        if (!validacion.valido) {
            Toast.fire({ icon: 'warning', title: validacion.mensaje });
            if (validacion.focusSelector) {
                $(validacion.focusSelector).trigger('focus');
            }
            return;
        }

        // TODO: Aquí conectarás tu fetch para cambiar la contraseña
        Toast.fire({
            icon: 'success',
            title: 'Validaciones de contraseña correctas. Listo para conectar el envío.'
        });
    });

    // Envío de edición de Nombres / Apellidos (solo validación básica por ahora)
    $('#frmPerfilUsuario').on('submit', function (e) {
        e.preventDefault();

        const nombres = $('#txtNombres').val().trim();
        const apellidos = $('#txtApellidos').val().trim();

        if (!nombres) {
            Toast.fire({ icon: 'warning', title: 'Debe ingresar sus nombres.' });
            $('#txtNombres').trigger('focus');
            return;
        }

        if (!apellidos) {
            Toast.fire({ icon: 'warning', title: 'Debe ingresar sus apellidos.' });
            $('#txtApellidos').trigger('focus');
            return;
        }

        // TODO: Aquí conectarás tu fetch para actualizar Nombres y Apellidos
        Toast.fire({
            icon: 'info',
            title: 'Datos validados. Listo para conectar el envío.'
        });
    });
});

async function cargarUsuario() {
    const $card = $('#cardDatosPerfil');
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Home/ObtenerUsuario', {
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
                icon: res.Valor || 'info',
                title: res.Mensaje || 'Proceso finalizado.'
            });
            return;
        }

        const p = res.Data;
        $('#txtNombres').val(p.Nombres);
        $('#txtApellidos').val(p.Apellidos);
        $('#txtNroCi').val(p.NroCi);
        $('#txtNombreRol').val(p.NombreRol);
        $('#txtCorreo').val(p.Correo);

    } catch (err) {
        console.error('Error al cargar precio vigente:', err);
        Toast.fire({ icon: 'error', title: 'Error al consultar el precio vigente del oro.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}

function actualizarFeedbackPassword() {
    const actual = $('#txtPasswordActual').val();
    const nueva = $('#txtPasswordNueva').val();
    const repetir = $('#txtPasswordRepetir').val();

    const $fbNueva = $('#lblFeedbackNueva');
    const $fbRepetir = $('#lblFeedbackRepetir');

    // Feedback de nueva contraseña
    if (!nueva) {
        $fbNueva
            .removeClass('text-danger text-success fw-semibold')
            .text('Debe tener al menos 7 caracteres y ser diferente a la actual.');
    } else if (nueva.length < 7) {
        $fbNueva
            .removeClass('text-success')
            .addClass('text-danger fw-semibold')
            .html(`<i class="fas fa-exclamation-triangle me-1"></i>Faltan ${7 - nueva.length} caracter(es) (mínimo 7).`);
    } else if (actual && nueva === actual) {
        $fbNueva
            .removeClass('text-success')
            .addClass('text-danger fw-semibold')
            .html('<i class="fas fa-exclamation-triangle me-1"></i>La nueva contraseña no puede ser igual a la actual.');
    } else {
        $fbNueva
            .removeClass('text-danger')
            .addClass('text-success fw-semibold')
            .html('<i class="fas fa-check-circle me-1"></i>Contraseña válida.');
    }

    // Feedback de confirmación
    if (!repetir) {
        $fbRepetir.removeClass('text-danger text-success fw-semibold').text('');
    } else if (nueva !== repetir) {
        $fbRepetir
            .removeClass('text-success')
            .addClass('text-danger fw-semibold')
            .html('<i class="fas fa-times-circle me-1"></i>Las contraseñas no coinciden.');
    } else {
        $fbRepetir
            .removeClass('text-danger')
            .addClass('text-success fw-semibold')
            .html('<i class="fas fa-check-circle me-1"></i>Las contraseñas coinciden.');
    }
}

function validarFormularioPassword() {
    const actual = $('#txtPasswordActual').val();
    const nueva = $('#txtPasswordNueva').val();
    const repetir = $('#txtPasswordRepetir').val();

    if (!actual || !actual.trim()) {
        return {
            valido: false,
            mensaje: 'Debe ingresar su contraseña actual.',
            focusSelector: '#txtPasswordActual'
        };
    }

    if (!nueva || !nueva.trim()) {
        return {
            valido: false,
            mensaje: 'Debe ingresar la nueva contraseña.',
            focusSelector: '#txtPasswordNueva'
        };
    }

    if (nueva.length < 7) {
        return {
            valido: false,
            mensaje: 'La nueva contraseña debe tener como mínimo 7 caracteres.',
            focusSelector: '#txtPasswordNueva'
        };
    }

    if (nueva === actual) {
        return {
            valido: false,
            mensaje: 'La nueva contraseña no puede ser igual a la contraseña actual.',
            focusSelector: '#txtPasswordNueva'
        };
    }

    if (!repetir) {
        return {
            valido: false,
            mensaje: 'Debe repetir la nueva contraseña.',
            focusSelector: '#txtPasswordRepetir'
        };
    }

    if (nueva !== repetir) {
        return {
            valido: false,
            mensaje: 'La confirmación no coincide con la nueva contraseña.',
            focusSelector: '#txtPasswordRepetir'
        };
    }

    return { valido: true, actual, nueva };
}

function limpiarFormularioPassword() {
    $('#txtPasswordActual, #txtPasswordNueva, #txtPasswordRepetir')
        .val('')
        .attr('type', 'password');

    $('.btn-toggle-password i')
        .removeClass('fa-eye-slash')
        .addClass('fa-eye');

    actualizarFeedbackPassword();
}

// fin