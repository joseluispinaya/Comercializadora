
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
    // Envío de cambio de contraseña
    $('#frmCambiarPassword').on('submit', async function (e) {
        e.preventDefault();

        const validacion = validarFormularioPassword();
        if (!validacion.valido) {
            Toast.fire({ icon: 'warning', title: validacion.mensaje });
            if (validacion.focusSelector) {
                $(validacion.focusSelector).trigger('focus');
            }
            return;
        }

        const $btn = $('#btnCambiarPassword');
        const $card = $('#cardCambiarPassword');

        $btn.prop('disabled', true);
        $card.LoadingOverlay('show');

        try {
            const response = await fetch('/Home/CambiarClave', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    PasswordActual: validacion.actual,
                    PasswordNueva: validacion.nueva
                })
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
                icon: resp?.Valor || (resp?.Estado ? 'success' : 'warning'),
                title: resp?.Mensaje || 'Proceso finalizado.'
            });

            if (resp && resp.Estado) {
                limpiarFormularioPassword();
            }

        } catch (err) {
            console.error('Error al cambiar la contraseña:', err);
        } finally {
            $card.LoadingOverlay('hide');
            $btn.prop('disabled', false);
        }
    });

    // Envío de edición de Nombres / Apellidos (solo validación básica por ahora)
    $('#frmPerfilUsuario').on('submit', async function (e) {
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

        const $btn = $('#btnGuardarPerfil');
        const $card = $('#cardDatosPerfil');
        let recargando = false;

        $btn.prop('disabled', true);
        $card.LoadingOverlay('show');

        try {
            const response = await fetch('/Home/ActualizarPerfil', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    Nombres: nombres,
                    Apellidos: apellidos
                })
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
                    title: resp?.Mensaje || 'No fue posible actualizar tus datos.'
                });
                return;
            }

            const nombreCompleto = resp.Data?.NombreCompleto || `${nombres} ${apellidos}`.trim();

            recargando = true;
            $card.LoadingOverlay('hide');

            alertaTimerNew(
                'Perfil actualizado',
                `<strong>${escaparHtml(nombreCompleto)}</strong>, actualizando tu sesión en <b></b> segundos...`,
                null,
                3500
            );
        } catch (err) {
            console.error('Error al actualizar perfil:', err);
            Toast.fire({ icon: 'error', title: 'Ocurrió un error al actualizar tus datos.' });
        } finally {
            if (!recargando) {
                $card.LoadingOverlay('hide');
                $btn.prop('disabled', false);
            }
        }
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
                icon: res?.Valor || 'warning',
                title: res?.Mensaje || 'No fue posible cargar los datos del perfil.'
            });
            return;
        }

        const p = res.Data;
        $('#txtNombres').val(p.Nombres || '');
        $('#txtApellidos').val(p.Apellidos || '');
        $('#txtNroCi').val(p.NroCi || '');
        $('#txtNombreRol').val(p.NombreRol || '');
        $('#txtCorreo').val(p.Correo || '');
        $('#lblPerfilNombreCompleto').text(p.NombreCompleto || `${p.Nombres || ''} ${p.Apellidos || ''}`.trim());
        $('#lblPerfilRol').text(p.NombreRol || '');

    } catch (err) {
        console.error('Error al cargar los datos del perfil:', err);
        Toast.fire({ icon: 'error', title: 'Error al consultar los datos de tu perfil.' });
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