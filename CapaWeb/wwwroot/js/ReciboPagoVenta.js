
let _cacheConfigReciboVenta = null;
let _cacheLogoReciboVenta = null;
let _cacheLogoUrlReciboVenta = '';

function cargarLogoReciboVentaComoPng(url) {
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

async function obtenerDatosComercialReciboVenta() {
    if (_cacheConfigReciboVenta) {
        return { config: _cacheConfigReciboVenta, logo: _cacheLogoReciboVenta };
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
                _cacheConfigReciboVenta = resp.Data;
                const urlLogo = resp.Data.LogoMostrar || '';
                if (urlLogo && urlLogo !== _cacheLogoUrlReciboVenta) {
                    _cacheLogoReciboVenta = await cargarLogoReciboVentaComoPng(urlLogo);
                    _cacheLogoUrlReciboVenta = urlLogo;
                }
            }
        }
    } catch (err) {
        console.warn('No se pudo cargar la configuración para el recibo de cobro:', err);
    }

    return {
        config: _cacheConfigReciboVenta || {
            NombreComercial: 'COMERCIALIZADORA DE ORO',
            Nit: '',
            Telefono: '',
            Direccion: '',
            Ciudad: 'Riberalta - Beni',
            MonedaSimbolo: 'Bs'
        },
        logo: _cacheLogoReciboVenta
    };
}

async function imprimirReciboPagoVenta(idVenta, idPagoVenta) {
    if (!idVenta || idVenta <= 0 || !idPagoVenta || idPagoVenta <= 0) {
        Toast.fire({ icon: 'warning', title: 'No se recibieron los datos necesarios para imprimir el recibo.' });
        return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
        Toast.fire({ icon: 'error', title: 'No se cargó la librería jsPDF.' });
        return;
    }

    const { jsPDF } = window.jspdf;

    try {
        const [respHttp, datosComercial] = await Promise.all([
            fetch(`/Ventas/ObtenerCompleta?idVenta=${encodeURIComponent(idVenta)}`, {
                method: 'GET',
                headers: { 'Accept': 'application/json' }
            }),
            obtenerDatosComercialReciboVenta()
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
                title: resp?.Mensaje || 'No se pudo obtener la información de la venta.'
            });
            return;
        }

        const cab = resp.Data.Cabecera;
        const pagos = Array.isArray(resp.Data.Pagos) ? resp.Data.Pagos : [];
        const pago = pagos.find(p => Number(p.IdPagoVenta) === Number(idPagoVenta));

        if (!pago) {
            Toast.fire({ icon: 'warning', title: 'No se encontró el pago especificado para imprimir.' });
            return;
        }

        const config = datosComercial?.config || {};
        const logo = datosComercial?.logo || null;
        const moneda = (config.MonedaSimbolo || 'Bs').trim();
        const nroRecibo = String(pago.IdPagoVenta).padStart(6, '0');

        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const margen = 15;

        // --- 1. ENCABEZADO COMERCIAL ---
        if (logo && logo.dataUrl) {
            const maxW = 26;
            const maxH = 20;
            const ratio = Math.min(maxW / logo.width, maxH / logo.height);
            doc.addImage(logo.dataUrl, 'PNG', margen, 12, logo.width * ratio, logo.height * ratio);
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12.5);
        doc.setTextColor(15, 23, 42);
        doc.text((config.NombreComercial || 'COMERCIALIZADORA DE ORO').toUpperCase(), pageWidth / 2, 16, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        const lineaDatos = [
            config.Nit ? `NIT: ${config.Nit}` : '',
            config.Ciudad || '',
            config.Telefono ? `Tel: ${config.Telefono}` : ''
        ].filter(Boolean).join('  |  ');
        if (lineaDatos) {
            doc.text(lineaDatos, pageWidth / 2, 21, { align: 'center' });
        }
        if (config.Direccion) {
            doc.text(config.Direccion, pageWidth / 2, 25.5, { align: 'center' });
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11.5);
        doc.setTextColor(22, 101, 52);
        doc.text('COMPROBANTE DE COBRO / PAGO DE VENTA', pageWidth / 2, 33, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(100, 116, 139);
        doc.text('DOCUMENTO INTERNO DE CONTROL Y ARCHIVO', pageWidth / 2, 37, { align: 'center' });

        doc.setDrawColor(22, 101, 52);
        doc.setLineWidth(0.5);
        doc.line(margen, 40, pageWidth - margen, 40);

        // --- 2. IDENTIFICADORES DEL RECIBO ---
        let y = 46;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`RECIBO N°: ${nroRecibo}   |   VENTA: ${cab.CodigoVenta || '--'}`, margen, y);

        if (pago.Activo === false) {
            doc.setTextColor(185, 28, 28);
            doc.text('*** PAGO ANULADO ***', pageWidth - margen, y, { align: 'right' });
        } else {
            doc.setTextColor(22, 101, 52);
            doc.text(`MEDIO: ${(pago.TipoPago || 'Efectivo').toUpperCase()}`, pageWidth - margen, y, { align: 'right' });
        }

        // --- 3. DATOS DEL PAGO Y EMPRESA ---
        y += 4;
        doc.autoTable({
            startY: y,
            theme: 'grid',
            body: [
                ['Empresa Compradora:', cab.EmpresaNombre || '--', 'Fecha de Pago:', pago.FechaPagoLocal || '--'],
                ['NIT:', cab.EmpresaNit || 'No registrado', 'Registrado por:', pago.Usuario || '--'],
                ['Contacto:', cab.EmpresaContacto || 'No registrado', 'Teléfono:', cab.EmpresaTelefono || 'No registrado'],
                ['Lote Referencia:', `${formatearGramos(cab.CantidadGramos)} g × ${moneda} ${formatearBs(cab.PrecioGramo)}/g`, 'Fecha Venta:', cab.FechaVentaLocal || '--']
            ],
            styles: { fontSize: 8.5, cellPadding: 2.3, textColor: [30, 41, 59] },
            columnStyles: {
                0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 36 },
                1: { cellWidth: 62 },
                2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 32 },
                3: { cellWidth: 50 }
            },
            margin: { left: margen, right: margen }
        });

        y = doc.lastAutoTable.finalY + 8;

        // --- 4. RESUMEN ECONÓMICO DEL COBRO ---
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text('DETALLE DEL PAGO Y ESTADO DE CUENTA DE LA VENTA', margen, y);

        const saldoActual = Number(cab.SaldoPendiente) || 0;

        doc.autoTable({
            startY: y + 3,
            theme: 'grid',
            head: [['Concepto', `Importe (${moneda})`]],
            body: [
                ['Monto Total de la Venta', `${moneda} ${formatearBs(cab.TotalBs)}`],
                ['MONTO RECIBIDO EN ESTE PAGO', `${moneda} ${formatearBs(pago.MontoPagado)}`],
                ['Total Pagado Acumulado (a la fecha)', `${moneda} ${formatearBs(cab.TotalPagado)}`],
                ['SALDO PENDIENTE ACTUAL', `${moneda} ${formatearBs(saldoActual)}`]
            ],
            headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
            styles: { fontSize: 9, cellPadding: 3, textColor: [15, 23, 42] },
            columnStyles: {
                0: { cellWidth: 125 },
                1: { halign: 'right', cellWidth: 55, fontStyle: 'bold' }
            },
            didParseCell: function (data) {
                if (data.section === 'body') {
                    if (data.row.index === 1) {
                        data.cell.styles.fillColor = [240, 253, 244];
                        data.cell.styles.fontStyle = 'bold';
                        data.cell.styles.textColor = [22, 101, 52];
                    }
                    if (data.row.index === 3) {
                        data.cell.styles.fillColor = [248, 250, 252];
                        data.cell.styles.fontStyle = 'bold';
                        data.cell.styles.textColor = saldoActual > 0 ? [185, 28, 28] : [22, 101, 52];
                    }
                }
            },
            margin: { left: margen, right: margen }
        });

        y = doc.lastAutoTable.finalY + 6;

        if (saldoActual <= 0 && pago.Activo !== false) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(22, 101, 52);
            doc.text('ESTADO: VENTA CANCELADA EN SU TOTALIDAD.', margen, y);
            y += 6;
        }

        // --- 5. OBSERVACIÓN DEL PAGO ---
        if (pago.Observacion && pago.Observacion.trim() !== '') {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(30, 41, 59);
            doc.text('Observación:', margen, y);

            doc.setFont('helvetica', 'normal');
            const lineasObs = doc.splitTextToSize(pago.Observacion.trim(), pageWidth - (margen * 2));
            doc.text(lineasObs, margen, y + 4.5);
            y += 4.5 + (lineasObs.length * 4.2) + 4;
        }

        // --- 6. FIRMAS ---
        let yFirmas = Math.max(y + 28, 175);
        if (yFirmas > pageHeight - 35) {
            doc.addPage();
            yFirmas = 45;
        }

        doc.setDrawColor(100, 116, 139);
        doc.setLineWidth(0.35);
        doc.setTextColor(30, 41, 59);
        doc.setFontSize(8.5);

        const xIzq = pageWidth * 0.28;
        const xDer = pageWidth * 0.72;

        doc.line(xIzq - 30, yFirmas, xIzq + 30, yFirmas);
        doc.setFont('helvetica', 'bold');
        doc.text('RECIBIDO POR (COMERCIALIZADORA)', xIzq, yFirmas + 4.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.text(pago.Usuario || 'Responsable', xIzq, yFirmas + 8.5, { align: 'center' });

        doc.line(xDer - 30, yFirmas, xDer + 30, yFirmas);
        doc.setFont('helvetica', 'bold');
        doc.text('ENTREGADO POR (EMPRESA)', xDer, yFirmas + 4.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.text(cab.EmpresaNombre || 'Representante', xDer, yFirmas + 8.5, { align: 'center' });
        if (cab.EmpresaNit) {
            doc.setFontSize(7.8);
            doc.text(`NIT: ${cab.EmpresaNit}`, xDer, yFirmas + 12.2, { align: 'center' });
        }

        // --- 7. PIE DE PÁGINA ---
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(
            `Comprobante interno de cobro N° ${nroRecibo} - Referencia Venta ${cab.CodigoVenta || '--'}`,
            pageWidth / 2,
            pageHeight - 12,
            { align: 'center' }
        );

        const pdfUrl = doc.output('bloburl');
        const ventana = window.open(pdfUrl, '_blank');

        if (!ventana) {
            Swal.fire({
                title: `Recibo de Cobro N° ${nroRecibo}`,
                text: 'El navegador bloqueó la ventana emergente del PDF. Presione el botón para abrirlo.',
                icon: 'info',
                showCancelButton: true,
                confirmButtonText: '<i class="fas fa-file-pdf me-1"></i>Abrir Comprobante A4',
                cancelButtonText: 'Cerrar'
            }).then((r) => {
                if (r.isConfirmed) window.open(pdfUrl, '_blank');
            });
        }
    } catch (err) {
        console.error('Error al generar recibo de cobro:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al generar el comprobante PDF.' });
    }
}