

let tablaData = null;
let datosReporte = [];
let filtrosAplicados = null;
let _cacheConfigRepCompras = null;
let _cacheLogoRepCompras = null;

$(function () {
    const hoy = new Date();
    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

    flatpickr('#txtFechaInicio', {
        dateFormat: 'd/m/Y',
        defaultDate: inicioMes,
        maxDate: 'today',
        allowInput: false,
        locale: 'es'
    });

    flatpickr('#txtFechaFin', {
        dateFormat: 'd/m/Y',
        defaultDate: 'today',
        maxDate: 'today',
        allowInput: false,
        locale: 'es'
    });

    inicializarSelect2Cliente();
    inicializarTabla();
    consultarReporteCompras();

    $('#btnConsultar').on('click', function () {
        consultarReporteCompras();
    });

    $('#btnGenerarPdf').on('click', function () {
        generarPdfCompras();
    });
});

// function formatearGramos(valor) {
//     const num = Number(valor);
//     if (isNaN(num)) return '0.000';
//     return num.toLocaleString('en-US', {
//         minimumFractionDigits: 3,
//         maximumFractionDigits: 3
//     });
// }

function obtenerFechaHoraActualStr() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function inicializarSelect2Cliente() {
    $('#cboBuscarCliente').empty().select2({
        placeholder: 'Todos los clientes (buscar por CI o nombre)...',
        allowClear: true,
        width: '100%',
        language: 'es',
        minimumInputLength: 2,
        ajax: {
            url: '/Clientes/Filtrar',
            type: 'GET',
            dataType: 'json',
            delay: 300,
            cache: false,
            data: function (params) {
                return { busqueda: params.term || '' };
            },
            processResults: function (resp) {
                if (!resp || !resp.Estado || !Array.isArray(resp.Data)) {
                    return { results: [] };
                }
                return {
                    results: resp.Data.map(c => ({
                        id: c.IdCliente,
                        text: `${c.Apellidos} ${c.Nombres} (CI: ${c.NroCi})`
                    }))
                };
            },
            error: function (xhr) {
                if (xhr.status === 401) manejarSesionExpirada();
            }
        }
    });
}

function inicializarTabla() {
    tablaData = $('#tbData').DataTable({
        responsive: true,
        ordering: false,
        pageLength: 10,
        language: {
            url: '/assets/plugins/datatables.net/es-ES.json',
            emptyTable: 'No existen compras para los filtros seleccionados.',
            zeroRecords: 'No se encontraron coincidencias.'
        },
        columns: [
            {
                data: null,
                render: function (data, type, row) {
                    const codigo = row.CodigoCompra || '--';
                    const fecha = row.FechaCompraLocal || '--';
                    if (type !== 'display') return `${codigo} ${fecha}`;

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-bold text-primary font-monospace text-nowrap">${escaparHtml(codigo)}</span>
                            <span class="small text-body-secondary text-nowrap">
                                <i class="far fa-clock me-1"></i>${escaparHtml(fecha)}
                            </span>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const nombre = row.ClienteNombre || '--';
                    const ci = row.ClienteCi || '--';
                    if (type !== 'display') return `${nombre} ${ci}`;

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-semibold text-truncate" style="max-width: 220px;" title="${escaparHtml(nombre)}">
                                ${escaparHtml(nombre)}
                            </span>
                            <span class="small text-body-secondary text-nowrap">CI: <span class="font-monospace">${escaparHtml(ci)}</span></span>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const gramosTxt = formatearGramos(row.CantidadGramos);
                    const precioTxt = formatearBs(row.PrecioGramo);
                    if (type !== 'display') return `${gramosTxt} ${precioTxt}`;

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-bold text-warning text-nowrap">${gramosTxt} g</span>
                            <span class="small text-body-secondary text-nowrap">Bs ${precioTxt} / g</span>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const totalTxt = formatearBs(row.TotalBs);
                    const tipo = row.TipoPago || 'Efectivo';
                    if (type !== 'display') return `${totalTxt} ${tipo}`;

                    const esQr = tipo.toUpperCase() === 'QR';
                    const badge = esQr ? 'text-bg-primary' : 'text-bg-success';
                    const claseMonto = row.Activo === false ? 'text-decoration-line-through text-body-secondary' : 'text-success';

                    return `
                        <div class="d-flex flex-column align-items-start gap-1">
                            <span class="fw-bold ${claseMonto} text-nowrap">Bs ${totalTxt}</span>
                            <span class="badge rounded-pill ${badge} bg-opacity-75 px-2 py-1 text-nowrap" style="font-size: 0.72rem;">
                                ${escaparHtml(tipo)}
                            </span>
                        </div>`;
                }
            },
            {
                data: 'Activo',
                className: 'text-center',
                render: function (data, type) {
                    if (type !== 'display') return data === false ? 'Anulada' : 'Activa';
                    return data === false
                        ? '<span class="badge rounded-pill text-bg-danger px-2 py-1">Anulada</span>'
                        : '<span class="badge rounded-pill text-bg-success px-2 py-1">Activa</span>';
                }
            }
        ]
    });
}

function calcularMetricasCompras(lista) {
    let activas = 0;
    let anuladas = 0;
    let totalGramos = 0;
    let totalBs = 0;
    let totalEfectivo = 0;
    let totalQr = 0;

    (lista || []).forEach(c => {
        if (c.Activo === false) {
            anuladas++;
            return;
        }
        activas++;
        const gramos = Number(c.CantidadGramos) || 0;
        const monto = Number(c.TotalBs) || 0;
        totalGramos += gramos;
        totalBs += monto;

        if ((c.TipoPago || '').toUpperCase() === 'QR') {
            totalQr += monto;
        } else {
            totalEfectivo += monto;
        }
    });

    const precioPromedio = totalGramos > 0 ? totalBs / totalGramos : 0;
    return { activas, anuladas, totalGramos, totalBs, totalEfectivo, totalQr, precioPromedio };
}

function actualizarResumenVista(lista) {
    const m = calcularMetricasCompras(lista);

    $('#lblTotalRegistros').text(m.activas);
    $('#lblTotalGramos').text(`${formatearGramos(m.totalGramos)} g`);
    $('#lblTotalBs').text(`Bs ${formatearBs(m.totalBs)}`);
    $('#lblResumenEfectivo').text(`Bs ${formatearBs(m.totalEfectivo)}`);
    $('#lblResumenQr').text(`Bs ${formatearBs(m.totalQr)}`);
    $('#lblPrecioPromedio').text(`Bs ${formatearBs(m.precioPromedio)}`);

    $('#btnGenerarPdf').prop('disabled', !lista || lista.length === 0);
}

async function consultarReporteCompras() {
    const fIni = $('#txtFechaInicio').val().trim();
    const fFin = $('#txtFechaFin').val().trim();

    if (!fIni || !fFin) {
        Toast.fire({ icon: 'warning', title: 'Debe seleccionar el rango de fechas.' });
        return;
    }

    const dtIni = parsearFechaDMY(fIni);
    const dtFin = parsearFechaDMY(fFin);
    if (dtIni && dtFin && dtIni > dtFin) {
        Toast.fire({ icon: 'warning', title: 'La fecha de inicio no puede ser mayor que la fecha de fin.' });
        return;
    }

    const idCliente = parseInt($('#cboBuscarCliente').val(), 10) || 0;
    const clienteTexto = idCliente > 0 ? ($('#cboBuscarCliente').find(':selected').text() || 'Seleccionado') : 'Todos';
    const tipoPago = $('#cboTipoPago').val() || null;
    const incluirAnuladas = $('#chkIncluirAnuladas').is(':checked');

    const payload = {
        FechaInicioStr: fIni,
        FechaFinStr: fFin,
        IdCliente: idCliente,
        TipoPago: tipoPago,
        Buscar: null,
        SoloActivos: !incluirAnuladas
    };

    const $card = $('#cardResultado');
    const $btn = $('#btnConsultar');

    $btn.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Compras/Listar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const resp = await response.json();
        if (!resp || !resp.Estado) {
            Toast.fire({ icon: resp?.Valor || 'warning', title: resp?.Mensaje || 'No fue posible consultar las compras.' });
            return;
        }

        datosReporte = resp.Data || [];
        filtrosAplicados = {
            fechaInicio: fIni,
            fechaFin: fFin,
            tipoPago: tipoPago || 'Todos',
            cliente: clienteTexto,
            incluirAnuladas
        };

        actualizarResumenVista(datosReporte);
        tablaData.clear().rows.add(datosReporte).draw();
    } catch (err) {
        console.error('Error al consultar reporte de compras:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al consultar el reporte.' });
    } finally {
        $card.LoadingOverlay('hide');
        $btn.prop('disabled', false);
    }
}

function cargarImagenPngReporte(url) {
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
                resolve({ dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height });
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = url;
    });
}

async function obtenerConfigComercial() {
    if (_cacheConfigRepCompras) {
        return { config: _cacheConfigRepCompras, logo: _cacheLogoRepCompras };
    }

    try {
        const res = await fetch('/Configuracion/Obtener', { headers: { 'Accept': 'application/json' } });
        if (res.status === 401) {
            manejarSesionExpirada();
            return null;
        }
        if (res.ok) {
            const json = await res.json();
            if (json && json.Estado && json.Data) {
                _cacheConfigRepCompras = json.Data;
                _cacheLogoRepCompras = await cargarImagenPngReporte(json.Data.LogoMostrar || '');
            }
        }
    } catch (err) {
        console.warn('No se pudo cargar la configuración para el PDF:', err);
    }

    return {
        config: _cacheConfigRepCompras || {
            NombreComercial: 'COMERCIALIZADORA DE ORO',
            Nit: '',
            Direccion: '',
            Ciudad: 'Riberalta - Beni',
            Telefono: '',
            MonedaSimbolo: 'Bs'
        },
        logo: _cacheLogoRepCompras
    };
}

async function generarPdfCompras() {
    if (!datosReporte || datosReporte.length === 0) {
        Toast.fire({ icon: 'warning', title: 'No hay registros cargados para exportar.' });
        return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
        Toast.fire({ icon: 'error', title: 'No se cargó la librería jsPDF.' });
        return;
    }

    const $btn = $('#btnGenerarPdf');
    $btn.prop('disabled', true);

    try {
        const datosComercial = await obtenerConfigComercial();
        if (!datosComercial) return;

        const { config, logo } = datosComercial;
        const moneda = (config.MonedaSimbolo || 'Bs').trim();
        const m = calcularMetricasCompras(datosReporte);

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const margen = 14;

        // --- 1. ENCABEZADO COMERCIAL ---
        if (logo && logo.dataUrl) {
            const maxW = 24;
            const maxH = 20;
            const ratio = Math.min(maxW / logo.width, maxH / logo.height);
            doc.addImage(logo.dataUrl, 'PNG', margen, 10, logo.width * ratio, logo.height * ratio);
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text((config.NombreComercial || 'COMERCIALIZADORA DE ORO').toUpperCase(), pageWidth / 2, 15, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        const lineaInfo = [
            config.Nit ? `NIT: ${config.Nit}` : '',
            config.Ciudad || '',
            config.Telefono ? `Tel: ${config.Telefono}` : ''
        ].filter(Boolean).join('  |  ');
        if (lineaInfo) {
            doc.text(lineaInfo, pageWidth / 2, 20, { align: 'center' });
        }
        if (config.Direccion) {
            doc.text(config.Direccion, pageWidth / 2, 24, { align: 'center' });
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(22, 101, 52);
        doc.text('REPORTE GENERAL DE COMPRAS DE ORO', pageWidth / 2, 31, { align: 'center' });

        doc.setDrawColor(22, 101, 52);
        doc.setLineWidth(0.5);
        doc.line(margen, 34, pageWidth - margen, 34);

        // --- 2. METADATOS DE FILTRO ---
        let y = 39;
        doc.setFontSize(8.2);
        doc.setTextColor(30, 41, 59);
        doc.setFont('helvetica', 'bold');
        doc.text(`Período: ${filtrosAplicados.fechaInicio} al ${filtrosAplicados.fechaFin}`, margen, y);
        doc.setFont('helvetica', 'normal');
        doc.text(`Emitido: ${obtenerFechaHoraActualStr()}`, pageWidth - margen, y, { align: 'right' });

        y += 4.5;
        doc.text(
            `Medio de Pago: ${filtrosAplicados.tipoPago}   |   Cliente: ${filtrosAplicados.cliente}`,
            margen,
            y
        );

        // --- 3. CUADRO RESUMEN EJECUTIVO ---
        y += 4;
        doc.autoTable({
            startY: y,
            theme: 'grid',
            head: [['Compras Activas', 'Total Oro (g)', 'Prom. Pond.', 'Total Efectivo', 'Total QR', 'Total Invertido']],
            body: [[
                `${m.activas}${m.anuladas > 0 ? ` (${m.anuladas} anul.)` : ''}`,
                `${formatearGramos(m.totalGramos)} g`,
                `${moneda} ${formatearBs(m.precioPromedio)}/g`,
                `${moneda} ${formatearBs(m.totalEfectivo)}`,
                `${moneda} ${formatearBs(m.totalQr)}`,
                `${moneda} ${formatearBs(m.totalBs)}`
            ]],
            headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59], fontSize: 7.8, halign: 'center', fontStyle: 'bold' },
            bodyStyles: { fontSize: 8.5, halign: 'center', fontStyle: 'bold', textColor: [15, 23, 42] },
            columnStyles: {
                5: { textColor: [22, 101, 52] }
            },
            margin: { left: margen, right: margen }
        });

        y = doc.lastAutoTable.finalY + 5;

        // --- 4. TABLA DETALLADA ---
        const filasBody = datosReporte.map((c, idx) => {
            const esAnulada = c.Activo === false;
            const clienteTxt = `${c.ClienteNombre || '--'}\nCI: ${c.ClienteCi || '--'}`;
            const codigoTxt = esAnulada ? `${c.CodigoCompra}\n[ANULADA]` : (c.CodigoCompra || '--');
            return [
                idx + 1,
                codigoTxt,
                c.FechaCompraLocal || '--',
                clienteTxt,
                formatearGramos(c.CantidadGramos),
                formatearBs(c.PrecioGramo),
                c.TipoPago || 'Efectivo',
                formatearBs(c.TotalBs)
            ];
        });

        doc.autoTable({
            startY: y,
            theme: 'striped',
            head: [['#', 'Código', 'Fecha', 'Cliente / C.I.', 'Oro (g)', 'Precio/g', 'Pago', `Total (${moneda})`]],
            body: filasBody,
            foot: [[
                '',
                'TOTALES ACTIVAS',
                `${m.activas} reg.`,
                '',
                `${formatearGramos(m.totalGramos)} g`,
                '',
                '',
                `${moneda} ${formatearBs(m.totalBs)}`
            ]],
            showFoot: 'lastPage',
            headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8, halign: 'center' },
            footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontSize: 8.2, fontStyle: 'bold' },
            styles: { fontSize: 7.8, cellPadding: 2, textColor: [30, 41, 59], valign: 'middle' },
            columnStyles: {
                0: { halign: 'center', cellWidth: 9 },
                1: { cellWidth: 26 },
                2: { cellWidth: 25 },
                3: { cellWidth: 48 },
                4: { halign: 'right', cellWidth: 20 },
                5: { halign: 'right', cellWidth: 19 },
                6: { halign: 'center', cellWidth: 15 },
                7: { halign: 'right', cellWidth: 20, fontStyle: 'bold' }
            },
            didParseCell: function (data) {
                if (data.section === 'body') {
                    const rowData = datosReporte[data.row.index];
                    if (rowData && rowData.Activo === false) {
                        data.cell.styles.textColor = [185, 28, 28];
                        data.cell.styles.fillColor = [254, 242, 242];
                    }
                }
                if (data.section === 'foot' && (data.column.index === 4 || data.column.index === 7)) {
                    data.cell.styles.halign = 'right';
                }
            },
            margin: { left: margen, right: margen, bottom: 20 }
        });

        // --- 5. BLOQUE DE FIRMAS ---
        let yFirmas = doc.lastAutoTable.finalY + 24;
        if (yFirmas > pageHeight - 25) {
            doc.addPage();
            yFirmas = 38;
        }

        doc.setDrawColor(100, 116, 139);
        doc.setLineWidth(0.3);
        doc.setFontSize(8.2);
        doc.setTextColor(30, 41, 59);

        const xIzqCentro = pageWidth * 0.28;
        const xDerCentro = pageWidth * 0.72;

        doc.line(xIzqCentro - 28, yFirmas, xIzqCentro + 28, yFirmas);
        doc.setFont('helvetica', 'bold');
        doc.text('ELABORADO POR', xIzqCentro, yFirmas + 4.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.text('Operador / Caja', xIzqCentro, yFirmas + 8.5, { align: 'center' });

        doc.line(xDerCentro - 28, yFirmas, xDerCentro + 28, yFirmas);
        doc.setFont('helvetica', 'bold');
        doc.text('V° B° ADMINISTRACIÓN', xDerCentro, yFirmas + 4.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.text(config.NombreComercial || 'Gerencia', xDerCentro, yFirmas + 8.5, { align: 'center' });

        // --- 6. PIE DE PÁGINA EN TODAS LAS HOJAS ---
        const totalPaginas = doc.internal.getNumberOfPages();
        for (let i = 1; i <= totalPaginas; i++) {
            doc.setPage(i);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(100, 116, 139);
            doc.text('Reporte generado por el Sistema de Gestión Comercial.', margen, pageHeight - 10);
            doc.text(`Página ${i} de ${totalPaginas}`, pageWidth - margen, pageHeight - 10, { align: 'right' });
        }

        const pdfUrl = doc.output('bloburl');
        const ventana = window.open(pdfUrl, '_blank');
        if (!ventana) {
            Swal.fire({
                title: 'Reporte de Compras listo',
                text: 'El navegador bloqueó la pestaña emergente. Presione el botón para abrir el PDF.',
                icon: 'info',
                showCancelButton: true,
                confirmButtonText: '<i class="fas fa-file-pdf me-1"></i>Abrir PDF',
                cancelButtonText: 'Cerrar'
            }).then(r => {
                if (r.isConfirmed) window.open(pdfUrl, '_blank');
            });
        }
    } catch (err) {
        console.error('Error al generar PDF de compras:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al generar el reporte PDF.' });
    } finally {
        $btn.prop('disabled', !datosReporte || datosReporte.length === 0);
    }
}