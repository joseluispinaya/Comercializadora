

let _cacheConfigPrestamo = null;
let _cacheLogoPrestamo = null;
let _cacheLogoUrlPrestamo = '';

function cargarLogoPrestamoComoPng(url) {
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

async function obtenerDatosComercialPrestamo() {
    if (_cacheConfigPrestamo) {
        return { config: _cacheConfigPrestamo, logo: _cacheLogoPrestamo };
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
                _cacheConfigPrestamo = resp.Data;
                const urlLogo = resp.Data.LogoMostrar || '';
                if (urlLogo && urlLogo !== _cacheLogoUrlPrestamo) {
                    _cacheLogoPrestamo = await cargarLogoPrestamoComoPng(urlLogo);
                    _cacheLogoUrlPrestamo = urlLogo;
                }
            }
        }
    } catch (err) {
        console.warn('No se pudo cargar la configuración para el documento de préstamo:', err);
    }

    return {
        config: _cacheConfigPrestamo || {
            NombreComercial: 'COMERCIALIZADORA DE ORO',
            Nit: '',
            Telefono: '',
            Direccion: '',
            Ciudad: 'Riberalta - Beni',
            MonedaSimbolo: 'Bs'
        },
        logo: _cacheLogoPrestamo
    };
}

function dibujarTicketPrestamo80mm(doc, cab, config, logo) {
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
        const anchoEtiqueta = doc.getTextWidth(etiqueta + ' ');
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

    // --- 3. TÍTULO Y CORRELATIVO ---
    textoCentrado('COMPROBANTE DE PRÉSTAMO', 9.5, 'bold', 4.0);
    textoCentrado(`N° ${cab.CodigoPrestamo || '--'}`, 10.5, 'bold', 4.5);

    if (cab.Activo === false) {
        y += 0.5;
        textoCentrado('*** PRÉSTAMO ANULADO ***', 9.5, 'bold', 4.2);
    }

    y += 1;
    lineaPunteada(y);
    y += 4.5;

    // --- 4. FECHAS Y ESTADO ---
    filaClaveValor('Fecha emisión:', cab.FechaPrestamoLocal || '--');
    filaClaveValor('Fecha límite:', cab.FechaCancelacionStr || '--', 8, true);
    filaClaveValor('Estado:', (cab.EstadoPago || 'Pendiente').toUpperCase(), 8, true);
    filaClaveValor('Atendido por:', cab.Usuario || '--');

    y += 1;
    lineaPunteada(y);
    y += 4.5;

    // --- 5. DATOS DEL CLIENTE ---
    filaClaveValor('Cliente:', cab.ClienteNombre || '--', 8, true);
    filaClaveValor('C.I.:', cab.ClienteCi || '--');
    if (cab.ClienteCelular) filaClaveValor('Celular:', cab.ClienteCelular);
    if (cab.ClienteDireccion) filaClaveValor('Dirección:', cab.ClienteDireccion, 7.5);

    y += 1.5;
    lineaSolida(y, 0.35);
    y += 4.5;

    // --- 6. DETALLE ECONÓMICO ---
    filaMonto('Capital prestado:', `${moneda} ${formatearBs(cab.MontoCapital)}`, 8.5, 'normal');
    filaMonto('Interés acordado:', `${moneda} ${formatearBs(cab.MontoInteres)}`, 8.5, 'normal');

    lineaSolida(y - 0.8, 0.45);
    y += 3.5;

    filaMonto('TOTAL A DEVOLVER:', `${moneda} ${formatearBs(cab.MontoTotal)}`, 10, 'bold');

    // Si se reimprime con abonos previos, reflejar avance actual
    if (Number(cab.TotalAbonado) > 0) {
        lineaPunteada(y - 0.8);
        y += 3.2;
        filaMonto('Total abonado:', `${moneda} ${formatearBs(cab.TotalAbonado)}`, 8.5, 'normal');
        filaMonto('SALDO PENDIENTE:', `${moneda} ${formatearBs(cab.SaldoPendiente)}`, 9.5, 'bold');
    }

    lineaSolida(y - 0.8, 0.45);
    y += 3.5;

    // --- 7. GARANTÍA Y OBSERVACIÓN ---
    if (cab.Garantia && cab.Garantia.trim() !== '') {
        filaClaveValor('Garantía:', cab.Garantia.trim(), 7.8, false);
    }
    if (cab.Observacion && cab.Observacion.trim() !== '') {
        filaClaveValor('Obs.:', cab.Observacion.trim(), 7.5, false);
    }

    y += 1.5;
    textoCentrado(
        'Declaro recibir conforme el monto señalado y me comprometo a cancelar el total hasta la fecha indicada.',
        7.2,
        'normal',
        3.2
    );

    // --- 8. FIRMA DEL CLIENTE ---
    y += 13;
    doc.setLineDashPattern([], 0);
    doc.setLineWidth(0.3);
    doc.line(margenX + 10, y, derechaX - 10, y);
    y += 3.8;

    textoCentrado('Firma del Cliente (Prestatario)', 7.8, 'bold', 3.4);
    textoCentrado(`${cab.ClienteNombre || ''} - CI: ${cab.ClienteCi || ''}`, 7.2, 'normal', 3.2);

    // --- 9. PIE ---
    y += 3;
    lineaPunteada(y);
    y += 4;
    textoCentrado('Conserve este comprobante como constancia.', 7.2, 'normal', 3.4);

    return y;
}

async function imprimirDocumentoPrestamoTicked(idPrestamo) {
    if (!idPrestamo || idPrestamo <= 0) {
        Toast.fire({ icon: 'warning', title: 'No se recibió un identificador de préstamo válido.' });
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
            obtenerDatosComercialPrestamo()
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
                title: resp?.Mensaje || 'No se pudo obtener el detalle del préstamo para imprimir.'
            });
            return;
        }

        const cab = resp.Data.Cabecera;
        const config = datosComercial?.config || {};
        const logo = datosComercial?.logo || null;

        // PASADA 1: medir altura real
        const docMedicion = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 380] });
        const yFinal = dibujarTicketPrestamo80mm(docMedicion, cab, config, logo);
        const altoExacto = Math.max(Math.ceil(yFinal + 6), 100);

        // PASADA 2: PDF final 80 mm × altoExacto
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, altoExacto] });
        dibujarTicketPrestamo80mm(doc, cab, config, logo);

        const pdfUrl = doc.output('bloburl');
        const ventana = window.open(pdfUrl, '_blank');

        if (!ventana) {
            Swal.fire({
                title: `Comprobante ${cab.CodigoPrestamo}`,
                text: 'El navegador bloqueó la ventana emergente del documento. Presione el botón para abrirlo.',
                icon: 'info',
                showCancelButton: true,
                confirmButtonText: '<i class="fas fa-print me-1"></i>Abrir Comprobante',
                cancelButtonText: 'Cerrar'
            }).then((r) => {
                if (r.isConfirmed) {
                    window.open(pdfUrl, '_blank');
                }
            });
        }
    } catch (err) {
        console.error('Error al generar el documento de préstamo:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al generar el comprobante PDF.' });
    }
}