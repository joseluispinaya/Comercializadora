
let _cacheConfigTicket = null;
let _cacheLogoTicket = null;
let _cacheLogoUrlTicket = '';

function formatearGramosTicket(valor) {
    const num = Number(valor);
    if (isNaN(num)) return '0.000';
    return num.toLocaleString('en-US', {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3
    });
}

function cargarImagenComoPng(url) {
    return new Promise((resolve) => {
        if (!url || url.toLowerCase().includes('no-image.png')) {
            resolve(null);
            return;
        }

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = img.naturalWidth || img.width;
                canvas.height = img.naturalHeight || img.height;

                const ctx = canvas.getContext('2d');
                // Fondo blanco para evitar transparencias negras en impresoras térmicas
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0);

                resolve({
                    dataUrl: canvas.toDataURL('image/png'),
                    width: canvas.width,
                    height: canvas.height
                });
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = url;
    });
}

async function obtenerDatosComercialParaTicket() {
    if (_cacheConfigTicket) {
        return { config: _cacheConfigTicket, logo: _cacheLogoTicket };
    }

    try {
        const response = await fetch('/Configuracion/Obtener', {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return null;
        }

        if (response.ok) {
            const resp = await response.json();
            if (resp && resp.Estado && resp.Data) {
                _cacheConfigTicket = resp.Data;
                const urlLogo = resp.Data.LogoMostrar || '';
                if (urlLogo && urlLogo !== _cacheLogoUrlTicket) {
                    _cacheLogoTicket = await cargarImagenComoPng(urlLogo);
                    _cacheLogoUrlTicket = urlLogo;
                }
            }
        }
    } catch (err) {
        console.warn('No se pudo cargar la configuración para el ticket:', err);
    }

    return {
        config: _cacheConfigTicket || {
            NombreComercial: 'COMERCIALIZADORA DE ORO "ROSARIO"',
            Nit: '',
            Telefono: '',
            Direccion: '',
            Ciudad: 'Riberalta - Beni',
            MonedaSimbolo: 'Bs'
        },
        logo: _cacheLogoTicket
    };
}

/**
 * Dibuja todo el ticket sobre una instancia jsPDF de 80 mm
 * y retorna la coordenada Y final (mm) para calcular el alto exacto del rollo.
 */
function dibujarTicketCompra80mm(doc, compra, config, logo) {
    const anchoPapel = 80;
    const margenX = 4;
    const anchoUtil = anchoPapel - (margenX * 2); // 72 mm imprimibles
    const centroX = anchoPapel / 2;
    const derechaX = anchoPapel - margenX;
    const moneda = (config.MonedaSimbolo || 'Bs').trim();

    let y = 5;

    // Color negro puro para nitidez en papel térmico
    doc.setTextColor(0, 0, 0);
    doc.setDrawColor(0, 0, 0);

    const lineaPunteada = (posY) => {
        doc.setLineWidth(0.25);
        doc.setLineDashPattern([1.2, 1.2], 0);
        doc.line(margenX, posY, derechaX, posY);
        doc.setLineDashPattern([], 0);
    };

    const lineaSolida = (posY, grosor = 0.35) => {
        doc.setLineDashPattern([], 0);
        doc.setLineWidth(grosor);
        doc.line(margenX, posY, derechaX, posY);
    };

    const textoCentrado = (texto, fontSize, estilo = 'normal', salto = 3.8) => {
        if (!texto) return;
        doc.setFont('helvetica', estilo);
        doc.setFontSize(fontSize);
        const lineas = doc.splitTextToSize(String(texto), anchoUtil);
        doc.text(lineas, centroX, y, { align: 'center' });
        y += lineas.length * salto;
    };

    const filaClaveValor = (etiqueta, valor, fontSize = 8, boldValor = false) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(fontSize);
        doc.text(etiqueta, margenX, y);

        doc.setFont('helvetica', boldValor ? 'bold' : 'normal');
        const anchoEtiqueta = doc.getTextWidth(etiqueta + '  ');
        const lineasValor = doc.splitTextToSize(String(valor || '--'), anchoUtil - anchoEtiqueta);
        doc.text(lineasValor, margenX + anchoEtiqueta, y);
        y += Math.max(1, lineasValor.length) * 3.8;
    };

    // --- 1. LOGOTIPO (si existe) ---
    if (logo && logo.dataUrl) {
        const maxAnchoLogo = 28;
        const maxAltoLogo = 16;
        const ratio = Math.min(maxAnchoLogo / logo.width, maxAltoLogo / logo.height);
        const wLogo = logo.width * ratio;
        const hLogo = logo.height * ratio;

        doc.addImage(logo.dataUrl, 'PNG', centroX - (wLogo / 2), y, wLogo, hLogo);
        y += hLogo + 3;
    }

    // --- 2. ENCABEZADO DE LA COMERCIALIZADORA ---
    textoCentrado((config.NombreComercial || 'COMERCIALIZADORA DE ORO').toUpperCase(), 10.5, 'bold', 4.4);

    if (config.Nit) {
        textoCentrado(`NIT: ${config.Nit}`, 8, 'normal', 3.5);
    }
    if (config.Direccion) {
        textoCentrado(config.Direccion, 7.5, 'normal', 3.4);
    }
    if (config.Ciudad) {
        textoCentrado(config.Ciudad, 7.5, 'normal', 3.4);
    }
    if (config.Telefono) {
        textoCentrado(`Tel / Cel: ${config.Telefono}`, 7.5, 'normal', 3.4);
    }

    y += 1.5;
    lineaPunteada(y);
    y += 4.5;

    // --- 3. TÍTULO Y CÓDIGO CORRELATIVO ---
    textoCentrado('COMPROBANTE DE COMPRA DE ORO', 9, 'bold', 4.0);
    textoCentrado(`N° ${compra.CodigoCompra || '--'}`, 10.5, 'bold', 4.5);

    if (compra.Activo === false) {
        y += 0.5;
        textoCentrado('*** COMPRA ANULADA ***', 9.5, 'bold', 4.2);
    }

    y += 1;
    lineaPunteada(y);
    y += 4.5;

    // --- 4. DATOS DE LA OPERACIÓN Y CLIENTE ---
    filaClaveValor('Fecha:', compra.FechaCompraLocal || '--');
    filaClaveValor('Atendido por: ', compra.Usuario || '--');
    filaClaveValor('Medio de pago:', compra.TipoPago || 'Efectivo', 8, true);

    y += 1;
    lineaPunteada(y);
    y += 4.5;

    filaClaveValor('Cliente:', compra.ClienteNombre || '--', 8, true);
    filaClaveValor('C.I.:', compra.ClienteCi || '--');
    if (compra.ClienteCelular) {
        filaClaveValor('Celular:', compra.ClienteCelular);
    }

    y += 1.5;
    lineaSolida(y, 0.35);
    y += 4.2;

    // --- 5. DETALLE DE LA COMPRA (sin autoTable) ---
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('DETALLE', margenX, y);
    doc.text('IMPORTE', derechaX, y, { align: 'right' });
    y += 2;
    lineaPunteada(y);
    y += 4.2;

    const gramosTxt = `${formatearGramosTicket(compra.CantidadGramos)} g`;
    const precioTxt = `${moneda} ${formatearBs(compra.PrecioGramo)}/g`;
    const totalTxt = `${moneda} ${formatearBs(compra.TotalBs)}`;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('Compra de Oro', margenX, y);
    doc.text(totalTxt, derechaX, y, { align: 'right' });
    y += 3.8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Peso: ${gramosTxt}  ×  ${precioTxt}`, margenX, y);
    y += 4.5;

    lineaSolida(y, 0.45);
    y += 5;

    // --- 6. TOTAL PAGADO ---
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('TOTAL PAGADO:', margenX, y);
    doc.text(totalTxt, derechaX, y, { align: 'right' });
    y += 3.5;

    lineaSolida(y, 0.45);
    y += 4.5;

    // --- 7. OBSERVACIÓN (si existe) ---
    if (compra.Observacion && compra.Observacion.trim() !== '') {
        filaClaveValor('Obs.:', compra.Observacion.trim(), 7.5, false);
        y += 1;
    }

    // --- 8. FIRMA DEL CLIENTE VENDEDOR ---
    y += 13;
    doc.setLineDashPattern([], 0);
    doc.setLineWidth(0.3);
    doc.line(margenX + 10, y, derechaX - 10, y);
    y += 3.8;

    textoCentrado('Firma del Cliente (Vendedor)', 7.8, 'bold', 3.4);
    textoCentrado(`${compra.ClienteNombre || ''} - CI: ${compra.ClienteCi || ''}`, 7.2, 'normal', 3.2);

    // --- 9. PIE DE TICKET ---
    y += 3;
    lineaPunteada(y);
    y += 4;
    textoCentrado('Gracias por su preferencia.', 7.8, 'bold', 3.5);
    textoCentrado('Conserve este comprobante como respaldo.', 7.2, 'normal', 3.4);

    return y;
}

async function imprimirTicket(idCompra) {
    if (!idCompra || idCompra <= 0) {
        Toast.fire({ icon: 'warning', title: 'No se recibió un identificador de compra válido.' });
        return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
        Toast.fire({ icon: 'error', title: 'No se cargó la librería jsPDF.' });
        return;
    }

    const { jsPDF } = window.jspdf;

    try {
        const [respCompraHttp, datosComercial] = await Promise.all([
            fetch(`/Compras/ObtenerPorId?idCompra=${encodeURIComponent(idCompra)}`, {
                method: 'GET',
                headers: { 'Accept': 'application/json' }
            }),
            obtenerDatosComercialParaTicket()
        ]);

        if (respCompraHttp.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (!respCompraHttp.ok) {
            throw new Error(`HTTP ${respCompraHttp.status}`);
        }

        const respCompra = await respCompraHttp.json();
        if (!respCompra || !respCompra.Estado || !respCompra.Data) {
            Toast.fire({
                icon: respCompra?.Valor || 'warning',
                title: respCompra?.Mensaje || 'No se pudo obtener el detalle de la compra para imprimir.'
            });
            return;
        }

        const compra = respCompra.Data;
        const config = datosComercial?.config || {};
        const logo = datosComercial?.logo || null;

        // PASADA 1: medir la altura exacta del contenido
        const docMedicion = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: [80, 350]
        });
        const yFinal = dibujarTicketCompra80mm(docMedicion, compra, config, logo);
        const altoExacto = Math.max(Math.ceil(yFinal + 6), 90);

        // PASADA 2: generar el PDF definitivo de 80 mm × altoExacto
        const doc = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: [80, altoExacto]
        });
        dibujarTicketCompra80mm(doc, compra, config, logo);

        // Opcional: si deseas que el diálogo de impresión se abra automático al cargar la pestaña, descomenta:
        // doc.autoPrint();

        const pdfUrl = doc.output('bloburl');
        const ventana = window.open(pdfUrl, '_blank');

        // Respaldo si el navegador bloqueó la ventana emergente tras el fetch
        if (!ventana) {
            Swal.fire({
                title: `Comprobante ${compra.CodigoCompra}`,
                text: 'El navegador bloqueó la ventana emergente del ticket. Presione el botón para abrirlo.',
                icon: 'info',
                showCancelButton: true,
                confirmButtonText: '<i class="fas fa-print me-1"></i>Abrir Ticket',
                cancelButtonText: 'Cerrar'
            }).then((r) => {
                if (r.isConfirmed) {
                    window.open(pdfUrl, '_blank');
                }
            });
        }
    } catch (err) {
        console.error('Error al generar el ticket de compra:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al generar el comprobante PDF.' });
    }
}

// Función para generar e imprimir el ticket de compra en formato PDF de 80 mm de ancho y altura dinámica.