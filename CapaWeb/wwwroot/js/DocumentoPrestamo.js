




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

function dibujarReportePrestamoCarta(doc, cab, config, logo) {
    const anchoPapel = doc.internal.pageSize.getWidth();   // 215.9 mm
    const altoPapel = doc.internal.pageSize.getHeight();   // 279.4 mm
    const margenX = 15;
    const anchoUtil = anchoPapel - (margenX * 2);          // 185.9 mm
    const derechaX = anchoPapel - margenX;
    const moneda = (config.MonedaSimbolo || 'Bs').trim();

    // Paleta sobria para impresión
    const colorPrimario = [30, 41, 59];     // Gris azulado oscuro (#1E293B)
    const colorAcento = [180, 130, 30];     // Dorado sobrio para detalles
    const colorFondoSuave = [248, 250, 252];// Gris muy claro (#F8FAFC)
    const colorBorde = [203, 213, 225];     // Gris borde (#CBD5E1)
    const colorTextoSec = [71, 85, 105];    // Gris texto secundario
    const colorRojo = [185, 28, 28];        // Rojo anulado

    let y = 14;

    // =========================================================
    // 1. ENCABEZADO CORPORATIVO (Logo + Datos | Recuadro Doc)
    // =========================================================
    const anchoCajaDoc = 64;
    const xCajaDoc = derechaX - anchoCajaDoc;
    let xTextoEmpresa = margenX;
    let yInicioHeader = y;
    let altoLogoUsado = 0;

    // Logo a la izquierda
    if (logo && logo.dataUrl) {
        const maxAnchoLogo = 28;
        const maxAltoLogo = 22;
        const ratio = Math.min(maxAnchoLogo / logo.width, maxAltoLogo / logo.height);
        const wLogo = logo.width * ratio;
        const hLogo = logo.height * ratio;

        doc.addImage(logo.dataUrl, 'PNG', margenX, y, wLogo, hLogo);
        xTextoEmpresa = margenX + wLogo + 4;
        altoLogoUsado = hLogo;
    }

    // Datos de la comercializadora
    const anchoMaxEmpresa = (xCajaDoc - 6) - xTextoEmpresa;
    let yEmpresa = y + 4;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...colorPrimario);
    const nombreComercial = (config.NombreComercial || 'COMERCIALIZADORA DE ORO').toUpperCase();
    const lineasNombre = doc.splitTextToSize(nombreComercial, anchoMaxEmpresa);
    doc.text(lineasNombre, xTextoEmpresa, yEmpresa);
    yEmpresa += lineasNombre.length * 5.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...colorTextoSec);

    if (config.Nit) {
        doc.text(`NIT: ${config.Nit}`, xTextoEmpresa, yEmpresa);
        yEmpresa += 4;
    }
    if (config.Direccion) {
        const lineasDir = doc.splitTextToSize(config.Direccion, anchoMaxEmpresa);
        doc.text(lineasDir, xTextoEmpresa, yEmpresa);
        yEmpresa += lineasDir.length * 3.8;
    }
    const lineaCiudadTel = [
        config.Ciudad || '',
        config.Telefono ? `Tel/Cel: ${config.Telefono}` : ''
    ].filter(Boolean).join('  |  ');

    if (lineaCiudadTel) {
        doc.text(lineaCiudadTel, xTextoEmpresa, yEmpresa);
        yEmpresa += 4;
    }

    // Recuadro derecho: Tipo de documento y correlativo
    const altoCajaDoc = 24;
    doc.setFillColor(...colorFondoSuave);
    doc.setDrawColor(...colorBorde);
    doc.setLineWidth(0.35);
    doc.roundedRect(xCajaDoc, yInicioHeader, anchoCajaDoc, altoCajaDoc, 2, 2, 'FD');

    // Franja superior del recuadro
    doc.setFillColor(...colorPrimario);
    doc.roundedRect(xCajaDoc, yInicioHeader, anchoCajaDoc, 7, 2, 2, 'F');
    doc.rect(xCajaDoc, yInicioHeader + 4, anchoCajaDoc, 3, 'F'); // Nivelar esquinas inferiores de la franja

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text('COMPROBANTE DE PRÉSTAMO', xCajaDoc + (anchoCajaDoc / 2), yInicioHeader + 4.8, { align: 'center' });

    doc.setFontSize(12);
    doc.setTextColor(...colorPrimario);
    doc.text(`N° ${cab.CodigoPrestamo || '--'}`, xCajaDoc + (anchoCajaDoc / 2), yInicioHeader + 14.5, { align: 'center' });

    const estadoTexto = cab.Activo === false
        ? 'ANULADO'
        : (cab.EstadoPago || 'PENDIENTE').toUpperCase();
    doc.setFontSize(8.5);
    doc.setTextColor(...(cab.Activo === false ? colorRojo : colorAcento));
    doc.text(`ESTADO: ${estadoTexto}`, xCajaDoc + (anchoCajaDoc / 2), yInicioHeader + 20.5, { align: 'center' });

    // Calcular fin del encabezado y trazar línea divisoria
    y = Math.max(yEmpresa, yInicioHeader + altoLogoUsado, yInicioHeader + altoCajaDoc) + 4;
    doc.setDrawColor(...colorPrimario);
    doc.setLineWidth(0.6);
    doc.line(margenX, y, derechaX, y);
    y += 6;

    // Banner adicional si está anulado
    if (cab.Activo === false) {
        doc.setFillColor(254, 226, 226);
        doc.setDrawColor(...colorRojo);
        doc.setLineWidth(0.3);
        doc.roundedRect(margenX, y, anchoUtil, 8, 1.5, 1.5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(...colorRojo);
        doc.text('*** DOCUMENTO ANULADO - SIN VALOR CONTABLE ***', anchoPapel / 2, y + 5.3, { align: 'center' });
        y += 12;
    }

    // =========================================================
    // 2. BLOQUE DE INFORMACIÓN (Cliente | Datos del Préstamo)
    // =========================================================
    const gapCol = 6;
    const anchoCol = (anchoUtil - gapCol) / 2;
    const xColDer = margenX + anchoCol + gapCol;
    const yBloqueInfo = y;

    const dibujarFilaInfo = (xBase, yPos, etiqueta, valor, maxAncho, boldValor = false) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...colorTextoSec);
        doc.text(etiqueta, xBase, yPos);

        const anchoEtiq = doc.getTextWidth(etiqueta + ' ');
        doc.setFont('helvetica', boldValor ? 'bold' : 'normal');
        doc.setTextColor(0, 0, 0);
        const lineas = doc.splitTextToSize(String(valor || '--'), maxAncho - anchoEtiq);
        doc.text(lineas, xBase + anchoEtiq, yPos);
        return yPos + (Math.max(1, lineas.length) * 4.5);
    };

    // Subtítulos de sección
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...colorPrimario);
    doc.text('DATOS DEL CLIENTE', margenX + 3, yBloqueInfo + 5.5);
    doc.text('DATOS DEL PRÉSTAMO', xColDer + 3, yBloqueInfo + 5.5);

    let yIzq = yBloqueInfo + 11;
    yIzq = dibujarFilaInfo(margenX + 3, yIzq, 'Cliente:', cab.ClienteNombre || '--', anchoCol - 6, true);
    yIzq = dibujarFilaInfo(margenX + 3, yIzq, 'C.I.:', cab.ClienteCi || '--', anchoCol - 6);
    if (cab.ClienteCelular) {
        yIzq = dibujarFilaInfo(margenX + 3, yIzq, 'Celular:', cab.ClienteCelular, anchoCol - 6);
    }
    if (cab.ClienteDireccion) {
        yIzq = dibujarFilaInfo(margenX + 3, yIzq, 'Dirección:', cab.ClienteDireccion, anchoCol - 6);
    }

    let yDer = yBloqueInfo + 11;
    yDer = dibujarFilaInfo(xColDer + 3, yDer, 'Fecha emisión:', cab.FechaPrestamoLocal || '--', anchoCol - 6);
    yDer = dibujarFilaInfo(xColDer + 3, yDer, 'Fecha límite:', cab.FechaCancelacionStr || '--', anchoCol - 6, true);
    yDer = dibujarFilaInfo(xColDer + 3, yDer, 'Estado pago:', (cab.EstadoPago || 'Pendiente').toUpperCase(), anchoCol - 6, true);
    yDer = dibujarFilaInfo(xColDer + 3, yDer, 'Atendido por:', cab.Usuario || '--', anchoCol - 6);

    const altoBloqueInfo = Math.max(yIzq, yDer) - yBloqueInfo + 2;

    // Bordes de las tarjetas de información
    doc.setDrawColor(...colorBorde);
    doc.setLineWidth(0.3);
    doc.roundedRect(margenX, yBloqueInfo, anchoCol, altoBloqueInfo, 1.5, 1.5, 'S');
    doc.roundedRect(xColDer, yBloqueInfo, anchoCol, altoBloqueInfo, 1.5, 1.5, 'S');
    doc.line(margenX, yBloqueInfo + 7.5, margenX + anchoCol, yBloqueInfo + 7.5);
    doc.line(xColDer, yBloqueInfo + 7.5, xColDer + anchoCol, yBloqueInfo + 7.5);

    y = yBloqueInfo + altoBloqueInfo + 8;

    // =========================================================
    // 3. DETALLE ECONÓMICO (Tabla)
    // =========================================================
    const altoFila = 8;
    const xMontoCol = derechaX - 4;

    // Cabecera de tabla
    doc.setFillColor(...colorPrimario);
    doc.rect(margenX, y, anchoUtil, altoFila, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text('CONCEPTO', margenX + 4, y + 5.4);
    doc.text(`IMPORTE (${moneda})`, xMontoCol, y + 5.4, { align: 'right' });
    y += altoFila;

    const dibujarFilaTabla = (concepto, monto, opciones = {}) => {
        const { bold = false, sombreado = false, fontSize = 9.5, colorTexto = [0, 0, 0] } = opciones;
        if (sombreado) {
            doc.setFillColor(...colorFondoSuave);
            doc.rect(margenX, y, anchoUtil, altoFila, 'F');
        }
        doc.setDrawColor(...colorBorde);
        doc.setLineWidth(0.25);
        doc.rect(margenX, y, anchoUtil, altoFila, 'S');

        doc.setFont('helvetica', bold ? 'bold' : 'normal');
        doc.setFontSize(fontSize);
        doc.setTextColor(...colorTexto);
        doc.text(concepto, margenX + 4, y + 5.4);
        doc.text(monto, xMontoCol, y + 5.4, { align: 'right' });
        y += altoFila;
    };

    dibujarFilaTabla('Capital prestado', `${moneda} ${formatearBs(cab.MontoCapital)}`);
    dibujarFilaTabla('Interés acordado', `${moneda} ${formatearBs(cab.MontoInteres)}`);
    dibujarFilaTabla('TOTAL A DEVOLVER', `${moneda} ${formatearBs(cab.MontoTotal)}`, {
        bold: true,
        sombreado: true,
        fontSize: 10.5,
        colorTexto: colorPrimario
    });

    // Si existen abonos previos, reflejar avance actual
    if (Number(cab.TotalAbonado) > 0) {
        y += 3;
        dibujarFilaTabla('Total abonado a la fecha', `${moneda} ${formatearBs(cab.TotalAbonado)}`);
        dibujarFilaTabla('SALDO PENDIENTE', `${moneda} ${formatearBs(cab.SaldoPendiente)}`, {
            bold: true,
            sombreado: true,
            fontSize: 10.5,
            colorTexto: colorRojo
        });
    }

    y += 8;

    // =========================================================
    // 4. GARANTÍA Y OBSERVACIONES
    // =========================================================
    const tieneGarantia = cab.Garantia && cab.Garantia.trim() !== '';
    const tieneObs = cab.Observacion && cab.Observacion.trim() !== '';

    if (tieneGarantia || tieneObs) {
        const yInicioNotas = y;
        let yNotas = y + 5.5;

        if (tieneGarantia) {
            yNotas = dibujarFilaInfo(margenX + 3, yNotas, 'Garantía:', cab.Garantia.trim(), anchoUtil - 6);
            yNotas += 1;
        }
        if (tieneObs) {
            yNotas = dibujarFilaInfo(margenX + 3, yNotas, 'Observaciones:', cab.Observacion.trim(), anchoUtil - 6);
        }

        const altoNotas = (yNotas - yInicioNotas) + 2;
        doc.setDrawColor(...colorBorde);
        doc.setLineWidth(0.3);
        doc.roundedRect(margenX, yInicioNotas, anchoUtil, altoNotas, 1.5, 1.5, 'S');
        y = yInicioNotas + altoNotas + 8;
    }

    // =========================================================
    // 5. CLÁUSULA DE CONFORMIDAD
    // =========================================================
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(...colorTextoSec);
    const textoConformidad = 'Declaro recibir conforme el monto señalado en el presente documento y me comprometo a cancelar el total acordado hasta la fecha límite indicada.';
    const lineasConformidad = doc.splitTextToSize(textoConformidad, anchoUtil);
    doc.text(lineasConformidad, margenX, y);
    y += (lineasConformidad.length * 4.5) + 24;

    // =========================================================
    // 6. FIRMAS (Prestatario y Comercializadora)
    // =========================================================
    const anchoLineaFirma = 68;
    const xFirmaIzqCentro = margenX + (anchoUtil * 0.25);
    const xFirmaDerCentro = margenX + (anchoUtil * 0.75);

    doc.setDrawColor(...colorPrimario);
    doc.setLineWidth(0.35);
    doc.line(xFirmaIzqCentro - (anchoLineaFirma / 2), y, xFirmaIzqCentro + (anchoLineaFirma / 2), y);
    doc.line(xFirmaDerCentro - (anchoLineaFirma / 2), y, xFirmaDerCentro + (anchoLineaFirma / 2), y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...colorPrimario);
    doc.text('Firma del Cliente (Prestatario)', xFirmaIzqCentro, y + 4.5, { align: 'center' });
    doc.text('Por la Comercializadora', xFirmaDerCentro, y + 4.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...colorTextoSec);
    doc.text(`${cab.ClienteNombre || ''}`, xFirmaIzqCentro, y + 8.5, { align: 'center' });
    doc.text(`C.I.: ${cab.ClienteCi || '--'}`, xFirmaIzqCentro, y + 12.2, { align: 'center' });
    doc.text(`Atendido por: ${cab.Usuario || '--'}`, xFirmaDerCentro, y + 8.5, { align: 'center' });

    // =========================================================
    // 7. PIE DE PÁGINA
    // =========================================================
    const yPie = altoPapel - 14;
    doc.setDrawColor(...colorBorde);
    doc.setLineWidth(0.25);
    doc.line(margenX, yPie, derechaX, yPie);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...colorTextoSec);
    doc.text('Conserve este comprobante como constancia de su operación.', margenX, yPie + 4.5);

    const fechaImpresion = new Date().toLocaleString('es-BO');
    doc.text(`Impreso: ${fechaImpresion}`, derechaX, yPie + 4.5, { align: 'right' });
}

async function imprimirDocumentoPrestamo(idPrestamo) {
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

        // PDF directo en tamaño Carta (Letter)
        const doc = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'letter'
        });

        dibujarReportePrestamoCarta(doc, cab, config, logo);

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