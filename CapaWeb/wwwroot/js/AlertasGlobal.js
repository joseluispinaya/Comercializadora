
$.LoadingOverlaySetup({
    backgroundClass: "lo-bg-glass",
    image: "/assets/img/dglogo.svg",
    imageAnimation: "1.5s pulse",  // imageAnimation: "1.5s fadein",
    imageColor: "#ffcc00",
    imageResizeFactor: 1.8, // Multiplica el tamaño solo de la imagen (prueba entre 1.5 y 2.5)
    maxSize: 160,           // Tope máximo base en píxeles
    minSize: 40,            // Tope mínimo para tarjetas pequeñas
    text: "Cargando, por favor espere...",
    textClass: "lo-texto-elegante",
    textResizeFactor: 0.22
});

// Configuración base de Toast (notificación pequeña)
const Toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    customClass: {
        popup: 'colored-toast'
    },
    didOpen: (toast) => {
        toast.onmouseenter = Swal.stopTimer;
        toast.onmouseleave = Swal.resumeTimer;
    }
});

// 1. Toast ejemplo de uso Toast.fire({ icon: 'success', title: 'Notificación Toast: Operación completada' });

// 2. Alertas Básicas por tipo
function alertaBasica(titulo, mensaje, icono) {

    let btnClass = 'btn-primary';

    // Asignamos el color del botón
    if (icono === 'success') btnClass = 'btn-success';
    else if (icono === 'warning') btnClass = 'btn-warning';
    else if (icono === 'error') btnClass = 'btn-danger';
    else if (icono === 'info') btnClass = 'btn-info';

    Swal.fire({
        title: titulo,
        text: mensaje,
        icon: icono,
        confirmButtonText: "Entendido",
        buttonsStyling: false, // Esto es importante para usar los botones de Bootstrap
        customClass: {
            confirmButton: 'btn ' + btnClass
        }
    });
}

// 3. Alerta con Timer (autocierre)
function alertaTimer(titulo, tiempo = 3000) {
    let timerInterval;

    Swal.fire({
        title: titulo,
        html: 'Esta ventana se cerrará automáticamente en <b></b> milisegundos.',
        timer: tiempo,
        timerProgressBar: true,
        confirmButtonColor: '#0d6efd',
        didOpen: () => {
            Swal.showLoading();
            const timer = Swal.getPopup().querySelector('b');
            timerInterval = setInterval(() => {
                timer.textContent = `${Swal.getTimerLeft()}`;
            }, 100);
        },
        willClose: () => {
            // Limpiamos el intervalo cuando se cierra para no consumir memoria
            clearInterval(timerInterval);
        }
    });
}

function alertaRedireccion(titulo, mensaje, urlDestino, icono = 'success', tiempoMs = 2500) {
    let timerInterval;

    Swal.fire({
        title: titulo,
        html: `${mensaje}<br><small class="text-body-secondary">Redirigiendo en <b></b> segundos...</small>`,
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
        window.location.href = urlDestino;
    });
}

function alertaRedireccionMaster(titulo, mensaje, urlDestino, icono = 'success', tiempoMs = 2500) {
    let timerInterval;

    Swal.fire({
        title: titulo,
        html: `${mensaje}<br><small class="text-body-secondary">Redirigiendo en <b></b> segundos...</small>`,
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

// 4. Alerta con Contenido HTML Personalizado
function alertaHtmlPersonalizada(titulo, smshtml, icono) {
    Swal.fire({
        title: titulo,
        icon: icono,
        html: smshtml,
        showCloseButton: true,
        focusConfirm: false,
        confirmButtonText: '<i class="fas fa-check me-1"></i> Entendido',
        confirmButtonAriaLabel: 'Thumbs up, great!',
        confirmButtonColor: '#0d6efd'
    });
}

// ==========================================================================
// Utilidades Globales Compartidas (disponibles en todas las vistas)
// ==========================================================================
let _sesionExpiradaEnCurso = false;

function manejarSesionExpirada() {
    if (_sesionExpiradaEnCurso) return;
    _sesionExpiradaEnCurso = true;

    Toast.fire({
        icon: 'warning',
        title: 'Su sesión ha expirado. Redirigiendo al inicio de sesión...'
    });
    setTimeout(() => window.location.replace('/Auth/Login'), 1500);
}

function escaparHtml(texto) {
    return $('<div>').text(texto ?? '').html();
}

function formatearBs(valor) {
    const num = Number(valor);
    if (isNaN(num)) return '0.00';
    return num.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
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

// fin 