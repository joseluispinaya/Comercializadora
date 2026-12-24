
$.LoadingOverlaySetup({
    backgroundClass: "lo-bg-glass",
    image: "/assets/img/dglogo.svg",
    imageAnimation: "1.5s pulse",  // imageAnimation: "1.5s fadein",
    imageColor: "#ffcc00",
    imageResizeFactor: 1.5, // Multiplica el tamaño solo de la imagen (prueba entre 1.5 y 2.5)
    maxSize: 160,           // Tope máximo base en píxeles
    minSize: 40,            // Tope mínimo para tarjetas pequeñas
    text: "Cargando, por favor espere...",
    textClass: "lo-texto-elegante",
    textResizeFactor: 0.15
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

// function alertaRedireccionMaster(titulo, mensaje, urlDestino, icono = 'success', tiempoMs = 2500) {
//     let timerInterval;

//     Swal.fire({
//         title: titulo,
//         html: `${mensaje}<br><small class="text-body-secondary">Redirigiendo en <b></b> segundos...</small>`,
//         icon: icono,
//         timer: tiempoMs,
//         timerProgressBar: true,
//         showConfirmButton: false,
//         allowOutsideClick: false,
//         allowEscapeKey: false,
//         didOpen: () => {
//             const b = Swal.getPopup().querySelector("b");
//             const actualizarContador = () => {
//                 const restante = Swal.getTimerLeft();
//                 if (b && restante !== undefined) {
//                     b.textContent = Math.ceil(restante / 1000);
//                 }
//             };
//             actualizarContador();
//             timerInterval = setInterval(actualizarContador, 100);
//         },
//         willClose: () => {
//             clearInterval(timerInterval);
//         }
//     }).then(() => {
//         window.location.replace(urlDestino);
//     });
// }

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

// no se esta usando
function formatearPruebaBs(valor) {
    const num = Number(valor);
    if (isNaN(num)) return '0,00';
    return num.toLocaleString('es-BO', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatearGramos(valor) {
    const num = Number(valor);
    if (isNaN(num)) return '0.000';
    return num.toLocaleString('en-US', {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3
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

/**
 * Valida y convierte un monto ingresado por el usuario a número JS seguro.
 * - Acepta: 1350 | 1350.50 | 1350,50 | 2,650.45 | 2.650,45
 * - Bloquea formatos ambiguos con separador de miles: 1.350 | 1,350 | 50.000
 */
function parsearMontoDecimal(valorTexto, maxDecimales = 2) {
    const limpio = String(valorTexto ?? '').trim().replace(/\s+/g, '');
    if (!limpio) {
        return { valido: false, valor: null, mensaje: 'Ingrese un monto numérico.' };
    }

    // 1. Formato simple sin separador de miles: 1350 | 1350.5 | 1350.50 | 1350,50
    const regexSimple = new RegExp(`^\\d+([.,]\\d{1,${maxDecimales}})?$`);
    if (regexSimple.test(limpio)) {
        const numero = Number(limpio.replace(',', '.'));
        return { valido: !isNaN(numero), valor: numero, mensaje: '' };
    }

    // 2. Formato con miles + decimales explícitos (ej. copiado de la bolsa: 2,650.45 o 2.650,45)
    const regexUS = new RegExp(`^\\d{1,3}(,\\d{3})+\\.\\d{1,${maxDecimales}}$`);
    if (regexUS.test(limpio)) {
        const numero = Number(limpio.replace(/,/g, ''));
        return { valido: !isNaN(numero), valor: numero, mensaje: '' };
    }

    const regexEU = new RegExp(`^\\d{1,3}(\\.\\d{3})+,\\d{1,${maxDecimales}}$`);
    if (regexEU.test(limpio)) {
        const numero = Number(limpio.replace(/\./g, '').replace(',', '.'));
        return { valido: !isNaN(numero), valor: numero, mensaje: '' };
    }

    // 3. Bloquear separador de miles ambiguo (ej: 1.350 o 1,350 o 50.000)
    if (/^(\d{1,3}(\.\d{3})+|\d{1,3}(,\d{3})+)$/.test(limpio)) {
        const ejemploSinMiles = limpio.replace(/[.,]/g, '');
        return {
            valido: false,
            valor: null,
            mensaje: `No use separador de miles ("${limpio}"). Escriba el monto seguido, ej: ${ejemploSinMiles} o ${ejemploSinMiles}.50`
        };
    }

    return {
        valido: false,
        valor: null,
        mensaje: `Formato no válido. Use solo números y hasta ${maxDecimales} decimales (ej: 1350 o 1350.50).`
    };
}

// fin 