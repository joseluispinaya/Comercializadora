
let _cacheConfigTicketPago = null;
let _cacheLogoTicketPago = null;
let _cacheLogoUrlTicketPago = '';

function cargarLogoTicketPagoComoPng(url) {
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

async function obtenerDatosComercialTicketPago() {
    if (_cacheConfigTicketPago) {
        return { config: _cacheConfigTicketPago, logo: _cacheLogoTicketPago };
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
                _cacheConfigTicketPago = resp.Data;
                const urlLogo = resp.Data.LogoMostrar || '';
                if (urlLogo && urlLogo !== _cacheLogoUrlTicketPago) {
                    _cacheLogoTicketPago = await cargarLogoTicketPagoComoPng(urlLogo);
                    _cacheLogoUrlTicketPago = urlLogo;
                }
            }
        }
    } catch (err) {
        console.warn('No se pudo cargar la configuración para el ticket de abono:', err);
    }

    return {
        config: _cacheConfigTicketPago || {
            NombreComercial: 'COMERCIALIZADORA DE ORO',
            Nit: '',
            Telefono: '',
            Direccion: '',
            Ciudad: 'Riberalta - Beni',
            MonedaSimbolo: 'Bs'
        },
        logo: _cacheLogoTicketPago
    };
}

function dibujarTicketPagoPrestamo80mm(doc, cab, pago, config, logo) {
    const anchoPapel = 80;
    const margenX = 4;
    const anchoUtil = anchoPapel - (margenX * 2); // 72 mm
    const centroX = anchoPapel / 2;
    const derechaX = anchoPapel - margenX;
    const moneda = (config.MonedaSimbolo || 'Bs').trim();

    let y = 5;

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

    const filaMonto = (etiqueta, montoTexto, fontSize = 8.5, estilo = 'normal') => {
        doc.setFont('helvetica', estilo);
        doc.setFontSize(fontSize);
        doc.text(etiqueta, margenX, y);
        doc.text(montoTexto, derechaX, y, { align: 'right' });
        y += 4.2;
    };

    // --- 1. LOGO ---
    if (logo && logo.dataUrl) {
        const maxAnchoLogo = 28;
        const maxAltoLogo = 16;
        const ratio = Math.min(maxAnchoLogo / logo.width, maxAltoLogo / logo.height);
        const wLogo = logo.width * ratio;
        const hLogo = logo.height * ratio;

        doc.addImage(logo.dataUrl, 'PNG', centroX - (wLogo / 2), y, wLogo, hLogo);
        y += hLogo + 3;
    }

    // --- 2. ENCABEZADO COMERCIAL ---
    textoCentrado((config.NombreComercial || 'COMERCIALIZADORA DE ORO').toUpperCase(), 10.5, 'bold', 4.4);
    if (config.Nit) textoCentrado(`NIT: ${config.Nit}`, 8, 'normal', 3.5);
    if (config.Direccion) textoCentrado(config.Direccion, 7.5, 'normal', 3.4);
    if (config.Ciudad) textoCentrado(config.Ciudad, 7.5, 'normal', 3.4);
    if (config.Telefono) textoCentrado(`Tel / Cel: ${config.Telefono}`, 7.5, 'normal', 3.4);

    y += 1.5;
    lineaPunteada(y);
    y += 4.5;

    // --- 3. TÍTULO Y REFERENCIAS ---
    textoCentrado('RECIBO DE ABONO A PRÉSTAMO', 9.2, 'bold', 4.0);
    textoCentrado(`Recibo N° ${String(pago.IdPagoPrestamo).padStart(6, '0')}`, 10, 'bold', 4.3);
    textoCentrado(`Préstamo: ${cab.CodigoPrestamo || '--'}`, 8.5, 'bold', 3.8);

    if (pago.Activo === false) {
        y += 0.5;
        textoCentrado('*** ABONO ANULADO ***', 9.5, 'bold', 4.2);
    }

    y += 1;
    lineaPunteada(y);
    y += 4.5;

    // --- 4. DATOS DEL PAGO Y CLIENTE ---
    filaClaveValor('Fecha pago:', pago.FechaPagoLocal || '--');
    filaClaveValor('Medio pago:', pago.TipoPago || 'Efectivo', 8, true);
    filaClaveValor('Atendido por:', pago.Usuario || '--');

    y += 1;
    lineaPunteada(y);
    y += 4.5;

    filaClaveValor('Cliente:', cab.ClienteNombre || '--', 8, true);
    filaClaveValor('C.I.:', cab.ClienteCi || '--');
    if (cab.ClienteCelular) {
        filaClaveValor('Celular:', cab.ClienteCelular);
    }

    y += 1.5;
    lineaSolida(y, 0.45);
    y += 5;

    // --- 5. MONTO DEL ABONO ACTUAL ---
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('MONTO ABONADO:', margenX, y);
    doc.text(`${moneda} ${formatearBs(pago.MontoPagado)}`, derechaX, y, { align: 'right' });
    y += 3.5;

    lineaSolida(y, 0.45);
    y += 4.5;

    // --- 6. ESTADO ACTUAL DEL PRÉSTAMO ---
    textoCentrado('ESTADO ACTUAL DEL PRÉSTAMO', 8, 'bold', 3.8);
    filaMonto('Total préstamo:', `${moneda} ${formatearBs(cab.MontoTotal)}`, 8, 'normal');
    filaMonto('Total abonado:', `${moneda} ${formatearBs(cab.TotalAbonado)}`, 8, 'normal');

    const saldoActual = Number(cab.SaldoPendiente) || 0;
    filaMonto('SALDO PENDIENTE:', `${moneda} ${formatearBs(saldoActual)}`, 9.2, 'bold');

    if (saldoActual <= 0) {
        y += 0.5;
        textoCentrado('*** PRÉSTAMO CANCELADO EN SU TOTALIDAD ***', 7.8, 'bold', 3.6);
    } else if (cab.FechaCancelacionStr) {
        filaClaveValor('Fecha límite:', cab.FechaCancelacionStr, 7.8, false);
    }

    if (pago.Observacion && pago.Observacion.trim() !== '') {
        y += 0.5;
        filaClaveValor('Obs.:', pago.Observacion.trim(), 7.5, false);
    }

    // --- 7. FIRMA ---
    y += 12;
    doc.setLineDashPattern([], 0);
    doc.setLineWidth(0.3);
    doc.line(margenX + 10, y, derechaX - 10, y);
    y += 3.8;

    textoCentrado('Firma / Conformidad', 7.8, 'bold', 3.4);
    textoCentrado(`${cab.ClienteNombre || ''} - CI: ${cab.ClienteCi || ''}`, 7.2, 'normal', 3.2);

    // --- 8. PIE ---
    y += 3;
    lineaPunteada(y);
    y += 4;
    textoCentrado('Gracias por su pago.', 7.8, 'bold', 3.5);
    textoCentrado('Conserve este recibo como constancia.', 7.2, 'normal', 3.4);

    return y;
}

async function imprimirTicketPagoPrestamo(idPrestamo, idPagoPrestamo) {
    if (!idPrestamo || idPrestamo <= 0 || !idPagoPrestamo || idPagoPrestamo <= 0) {
        Toast.fire({ icon: 'warning', title: 'No se recibieron los datos necesarios para imprimir el ticket.' });
        return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
        Toast.fire({ icon: 'error', title: 'No se cargó la librería jsPDF.' });
        return;
    }

    const { jsPDF } = window.jspdf;

    try {
        const [respHttp, datosComercial] = await Promise.all([
            fetch(`/Prestamos/ObtenerCompleto?idPrestamo=${encodeURIComponent(idPrestamo)}`, {
                method: 'GET',
                headers: { 'Accept': 'application/json' }
            }),
            obtenerDatosComercialTicketPago()
        ]);

        if (respHttp.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (!respHttp.ok) {
            throw new Error(`HTTP ${respHttp.status}`);
        }

        const resp = await respHttp.json();
        if (!resp || !resp.Estado || !resp.Data || !resp.Data.Cabecera) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No se pudo obtener la información del préstamo.'
            });
            return;
        }

        const cab = resp.Data.Cabecera;
        const pagos = Array.isArray(resp.Data.Pagos) ? resp.Data.Pagos : [];
        const pago = pagos.find(p => Number(p.IdPagoPrestamo) === Number(idPagoPrestamo));

        if (!pago) {
            Toast.fire({ icon: 'warning', title: 'No se encontró el abono especificado para imprimir.' });
            return;
        }

        const config = datosComercial?.config || {};
        const logo = datosComercial?.logo || null;

        // PASADA 1: medir altura real
        const docMedicion = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 360] });
        const yFinal = dibujarTicketPagoPrestamo80mm(docMedicion, cab, pago, config, logo);
        const altoExacto = Math.max(Math.ceil(yFinal + 6), 95);

        // PASADA 2: PDF final de 80 mm × altoExacto
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, altoExacto] });
        dibujarTicketPagoPrestamo80mm(doc, cab, pago, config, logo);

        const pdfUrl = doc.output('bloburl');
        const ventana = window.open(pdfUrl, '_blank');

        if (!ventana) {
            Swal.fire({
                title: `Recibo de Abono N° ${idPagoPrestamo}`,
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
        console.error('Error al generar el ticket de abono:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al generar el comprobante PDF.' });
    }
}