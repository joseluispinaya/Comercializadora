
const Toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    didOpen: (toast) => {
        toast.onmouseenter = Swal.stopTimer;
        toast.onmouseleave = Swal.resumeTimer;
    }
});

function alertaRedireccionHome(titulo, mensaje, urlDestino, icono = 'success', tiempoMs = 2500) {
    let timerInterval;

    Swal.fire({
        title: titulo,
        html: `${mensaje}<br><small class="text-success">Redirigiendo en <b></b> segundos...</small>`,
        icon: icono,
        timer: tiempoMs,
        timerProgressBar: true,
        showConfirmButton: false,
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => {
            const b = Swal.getPopup().querySelector("b");
            const actualizarContador = () => {
                const restante = Swal.getTimerLeft();
                if (b && restante !== undefined) {
                    b.textContent = Math.ceil(restante / 1000);
                }
            };
            actualizarContador();
            timerInterval = setInterval(actualizarContador, 100);
        },
        willClose: () => {
            clearInterval(timerInterval);
        }
    }).then(() => {
        window.location.replace(urlDestino);
    });
}

$(function () {
    // Toggle password visibility
    $(document).on('click', '#togglePassword, [data-password-toggle]', function (e) {
        e.preventDefault();

        const $btn = $(this);
        let $input = $btn.data('target') ? $($btn.data('target')) : $('#passwordInput');
        if (!$input.length) {
            $input = $btn.closest('.input-group').find('input');
        }

        const $icon = $btn.find('i');
        const isPassword = $input.attr('type') === 'password';

        $input.attr('type', isPassword ? 'text' : 'password');
        $icon.toggleClass('fa-eye fa-eye-slash');
    });

    // Enviar con Enter
    $("#emailInput, #passwordInput").on("keydown", function (e) {
        if (e.key === "Enter") {
            e.preventDefault();
            $("#loginButton").trigger("click");
        }
    });

    // Inicio de sesión
    $("#loginButton").on("click", async function () {
        const correo = $("#emailInput").val().trim();
        const password = $("#passwordInput").val().trim();
        const recordarme = $("#rememberMe").is(":checked");
        const $btnLogin = $(this);
        const returnUrl = $btnLogin.data("return-url") || "";

        if (correo === "") {
            Toast.fire({ icon: 'warning', title: 'Por favor, ingrese su correo.' });
            $("#emailInput").focus();
            return;
        }

        if (password === "") {
            Toast.fire({ icon: 'warning', title: 'Por favor, ingrese su contraseña.' });
            $("#passwordInput").focus();
            return;
        }

        $btnLogin.prop("disabled", true);
        let loginExitoso = false;

        $.LoadingOverlay("show", {
            backgroundClass: "lo-bg-glass",
            image: "/assets/img/dglogo.svg",
            imageAnimation: "1.5s pulse",
            imageColor: "#ffcc00",
            imageResizeFactor: 1.8,
            maxSize: 160,
            minSize: 40,
            text: "Verificando, por favor espere...",
            textClass: "lo-texto-elegante",
            textResizeFactor: 0.22
        });

        try {
            const url = returnUrl
                ? `/Auth/Login?returnUrl=${encodeURIComponent(returnUrl)}`
                : "/Auth/Login";

            const response = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json; charset=utf-8" },
                body: JSON.stringify({
                    Correo: correo,
                    Password: password,
                    Recordarme: recordarme
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const resp = await response.json();

            if (!resp || !resp.Estado) {
                Toast.fire({
                    icon: resp?.Valor || 'warning',
                    title: resp?.Mensaje || 'No se pudo iniciar sesión.'
                });
                return;
            }

            loginExitoso = true;

            const urlDestino = resp.Data?.RedirectUrl || "/Home/Index";
            const nombres = resp.Data?.Nombres || "Usuario";

            alertaRedireccionHome(
                `Bienvenido ${nombres}`,
                resp.Mensaje || "Sesión iniciada correctamente.",
                urlDestino,
                "success",
                2500
            );
        } catch (err) {
            console.error(err);
            Toast.fire({ icon: 'error', title: 'Error de comunicación con el servidor.' });
        } finally {
            $.LoadingOverlay("hide");
            if (!loginExitoso) {
                $btnLogin.prop("disabled", false);
            }
        }
    });
});

// fin