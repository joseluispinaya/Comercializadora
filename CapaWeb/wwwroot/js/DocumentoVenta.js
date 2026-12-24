
let _cacheConfigDocVenta = null;
let _cacheLogoDocVenta = null;
let _cacheLogoUrlDocVenta = '';

// function formatearGramosDocVenta(valor) {
//     const num = Number(valor);
//     if (isNaN(num)) return '0.000';
//     return num.toLocaleString('en-US', {
//         minimumFractionDigits: 3,
//         maximumFractionDigits: 3
//     });
// }

function cargarLogoDocVentaComoPng(url) {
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

async function obtenerDatosComercialDocVenta() {
    if (_cacheConfigDocVenta) {
        return { config: _cacheConfigDocVenta, logo: _cacheLogoDocVenta };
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
                _cacheConfigDocVenta = resp.Data;
                const urlLogo = resp.Data.LogoMostrar || '';
                if (urlLogo && urlLogo !== _cacheLogoUrlDocVenta) {
                    _cacheLogoDocVenta = await cargarLogoDocVentaComoPng(urlLogo);
                    _cacheLogoUrlDocVenta = urlLogo;
                }
            }
        }
    } catch (err) {
        console.warn('No se pudo cargar la configuración para el comprobante de venta:', err);
    }

    return {
        config: _cacheConfigDocVenta || {
            NombreComercial: 'COMERCIALIZADORA DE ORO',
            Nit: '',
            Telefono: '',
            Direccion: '',
            Ciudad: 'Riberalta - Beni',
            MonedaSimbolo: 'Bs'
        },
        logo: _cacheLogoDocVenta
    };
}

async function imprimirDocumentoVenta(idVenta) {
    if (!idVenta || idVenta <= 0) {
        Toast.fire({ icon: 'warning', title: 'No se recibió un identificador de venta válido.' });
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
            obtenerDatosComercialDocVenta()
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
                title: resp?.Mensaje || 'No se pudo obtener el detalle de la venta para imprimir.'
            });
            return;
        }

        const cab = resp.Data.Cabecera;
        const pagos = Array.isArray(resp.Data.Pagos) ? resp.Data.Pagos : [];
        const config = datosComercial?.config || {};
        const logo = datosComercial?.logo || null;
        const moneda = (config.MonedaSimbolo || 'Bs').trim();

        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const margen = 15;

        // --- 1. ENCABEZADO COMERCIAL ---
        if (logo && logo.dataUrl) {
            const maxW = 26;
            const maxH = 22;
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
        doc.setTextColor(180, 83, 9);
        doc.text('COMPROBANTE DE VENTA DE ORO', pageWidth / 2, 33, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(100, 116, 139);
        doc.text('DOCUMENTO INTERNO DE CONTROL Y ARCHIVO', pageWidth / 2, 37, { align: 'center' });

        doc.setDrawColor(180, 83, 9);
        doc.setLineWidth(0.5);
        doc.line(margen, 40, pageWidth - margen, 40);

        // --- 2. CÓDIGO Y ESTADO ---
        let y = 46;
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.text(`N° VENTA: ${cab.CodigoVenta || '--'}`, margen, y);

        const estadoStr = cab.Activo === false
            ? 'ESTADO: ANULADA'
            : `ESTADO DE PAGO: ${(cab.EstadoPago || 'Pendiente').toUpperCase()}`;
        if (cab.Activo === false) {
            doc.setTextColor(185, 28, 28);
        } else if (Number(cab.IdEstadoPago) === 3) {
            doc.setTextColor(22, 101, 52);
        } else {
            doc.setTextColor(180, 83, 9);
        }
        doc.text(estadoStr, pageWidth - margen, y, { align: 'right' });

        // --- 3. DATOS DE LA EMPRESA Y OPERACIÓN ---
        y += 4;
        const filasInfo = [
            ['Empresa Compradora:', cab.EmpresaNombre || '--', 'Fecha Venta:', cab.FechaVentaLocal || '--'],
            ['NIT:', cab.EmpresaNit || 'No registrado', 'Atendido por:', cab.Usuario || '--'],
            ['Contacto:', cab.EmpresaContacto || 'No registrado', 'Teléfono:', cab.EmpresaTelefono || 'No registrado'],
            ['Dirección:', cab.EmpresaDireccion || 'No registrada', 'Cancelación Total:', cab.FechaCancelacionRealLocal || 'Pendiente']
        ];

        doc.autoTable({
            startY: y,
            body: filasInfo,
            theme: 'grid',
            styles: { fontSize: 8.5, cellPadding: 2.2, textColor: [30, 41, 59] },
            columnStyles: {
                0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 36 },
                1: { cellWidth: 62 },
                2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 34 },
                3: { cellWidth: 48 }
            },
            margin: { left: margen, right: margen }
        });

        y = doc.lastAutoTable.finalY + 7;

        // --- 4. DETALLE DEL LOTE VENDIDO ---
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text('1. DETALLE DE LA OPERACIÓN', margen, y);

        doc.autoTable({
            startY: y + 2.5,
            theme: 'grid',
            head: [['Descripción', 'Cantidad (Gramos)', `Precio / Gramo (${moneda})`, `Total Venta (${moneda})`]],
            body: [[
                'Venta de Oro Físico',
                `${formatearGramos(cab.CantidadGramos)} g`,
                `${moneda} ${formatearBs(cab.PrecioGramo)}`,
                `${moneda} ${formatearBs(cab.TotalBs)}`
            ]],
            headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5, halign: 'center' },
            styles: { fontSize: 9, cellPadding: 3, textColor: [15, 23, 42] },
            columnStyles: {
                0: { cellWidth: 66 },
                1: { halign: 'right', cellWidth: 38, fontStyle: 'bold' },
                2: { halign: 'right', cellWidth: 38 },
                3: { halign: 'right', cellWidth: 38, fontStyle: 'bold' }
            },
            margin: { left: margen, right: margen }
        });

        y = doc.lastAutoTable.finalY + 5;

        // --- 5. RESUMEN FINANCIERO (DERECHA) ---
        doc.autoTable({
            startY: y,
            theme: 'grid',
            body: [
                ['TOTAL VENTA:', `${moneda} ${formatearBs(cab.TotalBs)}`],
                ['TOTAL PAGADO:', `${moneda} ${formatearBs(cab.TotalPagado)}`],
                ['SALDO PENDIENTE:', `${moneda} ${formatearBs(cab.SaldoPendiente)}`]
            ],
            styles: { fontSize: 9, cellPadding: 2.5 },
            columnStyles: {
                0: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [30, 41, 59], cellWidth: 42 },
                1: { halign: 'right', fontStyle: 'bold', cellWidth: 42 }
            },
            didParseCell: function (data) {
                if (data.column.index === 1) {
                    if (data.row.index === 1) data.cell.styles.textColor = [22, 101, 52];
                    if (data.row.index === 2) {
                        data.cell.styles.textColor = Number(cab.SaldoPendiente) > 0 ? [185, 28, 28] : [22, 101, 52];
                    }
                }
            },
            margin: { left: pageWidth - margen - 84, right: margen }
        });

        y = doc.lastAutoTable.finalY + 7;

        // --- 6. HISTORIAL DE PAGOS RECIBIDOS ---
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text('2. DETALLE DE PAGOS RECIBIDOS', margen, y);

        if (pagos.length > 0) {
            const bodyPagos = pagos.map((p, i) => [
                i + 1,
                p.FechaPagoLocal || '--',
                p.TipoPago || 'Efectivo',
                `${moneda} ${formatearBs(p.MontoPagado)}`,
                p.Usuario || '--',
                p.Activo === false ? 'ANULADO' : 'VÁLIDO'
            ]);

            doc.autoTable({
                startY: y + 2.5,
                theme: 'striped',
                head: [['#', 'Fecha Pago', 'Medio', `Monto (${moneda})`, 'Registrado por', 'Estado']],
                body: bodyPagos,
                headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8, halign: 'center' },
                styles: { fontSize: 8.2, cellPadding: 2.2, textColor: [30, 41, 59] },
                columnStyles: {
                    0: { halign: 'center', cellWidth: 10 },
                    1: { cellWidth: 32 },
                    2: { halign: 'center', cellWidth: 22 },
                    3: { halign: 'right', cellWidth: 32, fontStyle: 'bold' },
                    4: { cellWidth: 58 },
                    5: { halign: 'center', cellWidth: 26 }
                },
                didParseCell: function (data) {
                    if (data.section === 'body') {
                        const row = pagos[data.row.index];
                        if (row && row.Activo === false) {
                            data.cell.styles.textColor = [185, 28, 28];
                        }
                    }
                },
                margin: { left: margen, right: margen }
            });

            y = doc.lastAutoTable.finalY + 6;
        } else {
            y += 5;
            doc.setFont('helvetica', 'italic');
            doc.setFontSize(8.5);
            doc.setTextColor(100, 116, 139);
            doc.text('Venta registrada a crédito sin pago inicial a la fecha de emisión.', margen, y);
            y += 7;
        }

        // --- 7. OBSERVACIÓN ---
        if (cab.Observacion && cab.Observacion.trim() !== '') {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(30, 41, 59);
            doc.text('Observaciones:', margen, y);

            doc.setFont('helvetica', 'normal');
            const lineasObs = doc.splitTextToSize(cab.Observacion.trim(), pageWidth - (margen * 2));
            doc.text(lineasObs, margen, y + 4.5);
            y += 4.5 + (lineasObs.length * 4.2) + 4;
        }

        // --- 8. BLOQUE DE FIRMAS ---
        let yFirmas = Math.max(y + 24, pageHeight - 48);
        if (yFirmas > pageHeight - 32) {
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
        doc.text('ENTREGADO POR (COMERCIALIZADORA)', xIzq, yFirmas + 4.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.text(cab.Usuario || 'Responsable', xIzq, yFirmas + 8.5, { align: 'center' });

        doc.line(xDer - 30, yFirmas, xDer + 30, yFirmas);
        doc.setFont('helvetica', 'bold');
        doc.text('RECIBIDO CONFORME (EMPRESA)', xDer, yFirmas + 4.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.text(cab.EmpresaNombre || 'Representante', xDer, yFirmas + 8.5, { align: 'center' });
        if (cab.EmpresaNit) {
            doc.setFontSize(7.8);
            doc.text(`NIT: ${cab.EmpresaNit}`, xDer, yFirmas + 12.2, { align: 'center' });
        }

        // --- 9. PIE DE PÁGINA ---
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(
            `Comprobante interno para archivo de ${config.NombreComercial || 'la comercializadora'} - Código ${cab.CodigoVenta || '--'}`,
            pageWidth / 2,
            pageHeight - 12,
            { align: 'center' }
        );

        const pdfUrl = doc.output('bloburl');
        const ventana = window.open(pdfUrl, '_blank');

        if (!ventana) {
            Swal.fire({
                title: `Comprobante ${cab.CodigoVenta}`,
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
        console.error('Error al generar comprobante de venta:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al generar el comprobante PDF.' });
    }
}