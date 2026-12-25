
let tablaData = null;
let datosReporte = [];
let filtrosAplicados = null;
let _cacheConfigRepVentas = null;
let _cacheLogoRepVentas = null;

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

    inicializarSelect2Empresa();
    inicializarTabla();
    consultarReporteVentas();

    $('#btnConsultar').on('click', function () {
        consultarReporteVentas();
    });

    $('#btnGenerarPdf').on('click', function () {
        generarPdfVentas();
    });
});

function obtenerFechaHoraActualStr() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function inicializarSelect2Empresa() {
    $('#cboBuscarEmpresa').empty().select2({
        placeholder: 'Todas las empresas (buscar por razón social o NIT)...',
        allowClear: true,
        width: '100%',
        language: 'es',
        minimumInputLength: 2,
        ajax: {
            url: '/Empresas/Filtrar',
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
                    results: resp.Data.map(emp => {
                        const nitTxt = emp.Nit ? ` (NIT: ${emp.Nit})` : '';
                        return {
                            id: emp.IdEmpresa,
                            text: `${emp.RazonSocial}${nitTxt}`
                        };
                    })
                };
            },
            error: function (xhr) {
                if (xhr.status === 401) manejarSesionExpirada();
            }
        }
    });
}

function obtenerBadgeEstado(idEstado, texto, activo) {
    if (activo === false) {
        return { clase: 'text-bg-danger', texto: 'Anulada' };
    }
    switch (Number(idEstado)) {
        case 3:
            return { clase: 'text-bg-success', texto: texto || 'Pagado' };
        case 2:
            return { clase: 'text-bg-info', texto: texto || 'Parcial' };
        default:
            return { clase: 'text-bg-warning', texto: texto || 'Pendiente' };
    }
}

function inicializarTabla() {
    tablaData = $('#tbData').DataTable({
        responsive: true,
        ordering: false,
        pageLength: 10,
        language: {
            url: '/assets/plugins/datatables.net/es-ES.json',
            emptyTable: 'No existen ventas para los filtros seleccionados.',
            zeroRecords: 'No se encontraron coincidencias.'
        },
        columns: [
            {
                data: null,
                render: function (data, type, row) {
                    const codigo = row.CodigoVenta || '--';
                    const fecha = row.FechaVentaLocal || '--';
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
                    const nombre = row.EmpresaNombre || '--';
                    const nit = (row.EmpresaNit || '').trim() || 'S/N';
                    if (type !== 'display') return `${nombre} ${nit}`;

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-semibold text-truncate" style="max-width: 220px;" title="${escaparHtml(nombre)}">
                                ${escaparHtml(nombre)}
                            </span>
                            <span class="small text-body-secondary text-nowrap">NIT: <span class="font-monospace">${escaparHtml(nit)}</span></span>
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
                    const pagadoTxt = formatearBs(row.TotalPagado);
                    if (type !== 'display') return `${totalTxt} ${pagadoTxt}`;

                    const claseTotal = row.Activo === false ? 'text-decoration-line-through text-body-secondary' : '';
                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-bold ${claseTotal} text-nowrap">Bs ${totalTxt}</span>
                            <span class="small text-success text-nowrap">Cobrado: Bs ${pagadoTxt}</span>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const saldo = Number(row.SaldoPendiente) || 0;
                    const badge = obtenerBadgeEstado(row.IdEstadoPago, row.EstadoPago, row.Activo);
                    if (type !== 'display') return `${formatearBs(saldo)} ${badge.texto}`;

                    const claseSaldo = row.Activo === false
                        ? 'text-decoration-line-through text-body-secondary'
                        : (saldo > 0 ? 'text-danger' : 'text-success');

                    return `
                        <div class="d-flex flex-column align-items-start gap-1">
                            <span class="fw-bold ${claseSaldo} text-nowrap">Bs ${formatearBs(saldo)}</span>
                            <span class="badge rounded-pill ${badge.clase} px-2 py-1" style="font-size: 0.72rem;">
                                ${escaparHtml(badge.texto)}
                            </span>
                        </div>`;
                }
            }
        ]
    });
}

function calcularMetricasVentas(lista) {
    let activas = 0;
    let anuladas = 0;
    let totalGramos = 0;
    let totalVendido = 0;
    let totalCobrado = 0;
    let totalSaldo = 0;

    (lista || []).forEach(v => {
        if (v.Activo === false) {
            anuladas++;
            return;
        }
        activas++;
        totalGramos += Number(v.CantidadGramos) || 0;
        totalVendido += Number(v.TotalBs) || 0;
        totalCobrado += Number(v.TotalPagado) || 0;
        totalSaldo += Number(v.SaldoPendiente) || 0;
    });

    const precioPromedio = totalGramos > 0 ? totalVendido / totalGramos : 0;
    return { activas, anuladas, totalGramos, totalVendido, totalCobrado, totalSaldo, precioPromedio };
}

function actualizarResumenVista(lista) {
    const m = calcularMetricasVentas(lista);

    $('#lblTotalRegistros').text(m.activas);
    $('#lblTotalGramos').text(`${formatearGramos(m.totalGramos)} g`);
    $('#lblTotalVendido').text(`Bs ${formatearBs(m.totalVendido)}`);
    $('#lblTotalSaldoBadge').text(`Bs ${formatearBs(m.totalSaldo)}`);

    $('#lblResumenCobrado').text(`Bs ${formatearBs(m.totalCobrado)}`);
    $('#lblResumenSaldo').text(`Bs ${formatearBs(m.totalSaldo)}`);
    $('#lblPrecioPromedio').text(`Bs ${formatearBs(m.precioPromedio)}`);

    $('#btnGenerarPdf').prop('disabled', !lista || lista.length === 0);
}

async function consultarReporteVentas() {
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

    const idEmpresa = parseInt($('#cboBuscarEmpresa').val(), 10) || 0;
    const empresaTexto = idEmpresa > 0 ? ($('#cboBuscarEmpresa').find(':selected').text() || 'Seleccionada') : 'Todas';
    const idEstadoPago = parseInt($('#cboEstadoPago').val(), 10) || 0;
    const estadoTexto = $('#cboEstadoPago option:selected').text() || 'Todos';
    const incluirAnuladas = $('#chkIncluirAnuladas').is(':checked');

    const payload = {
        FechaInicioStr: fIni,
        FechaFinStr: fFin,
        IdEmpresa: idEmpresa,
        IdEstadoPago: idEstadoPago,
        Buscar: null,
        SoloActivos: !incluirAnuladas
    };

    const $card = $('#cardResultado');
    const $btn = $('#btnConsultar');

    $btn.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Ventas/Listar', {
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

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'Solo un Administrador puede generar reportes de ventas.' });
            return;
        }

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const resp = await response.json();
        if (!resp || !resp.Estado) {
            Toast.fire({ icon: resp?.Valor || 'warning', title: resp?.Mensaje || 'No fue posible consultar las ventas.' });
            return;
        }

        datosReporte = resp.Data || [];
        filtrosAplicados = {
            fechaInicio: fIni,
            fechaFin: fFin,
            estado: estadoTexto,
            empresa: empresaTexto,
            incluirAnuladas
        };

        actualizarResumenVista(datosReporte);
        tablaData.clear().rows.add(datosReporte).draw();
    } catch (err) {
        console.error('Error al consultar reporte de ventas:', err);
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
    if (_cacheConfigRepVentas) {
        return { config: _cacheConfigRepVentas, logo: _cacheLogoRepVentas };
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
                _cacheConfigRepVentas = json.Data;
                _cacheLogoRepVentas = await cargarImagenPngReporte(json.Data.LogoMostrar || '');
            }
        }
    } catch (err) {
        console.warn('No se pudo cargar la configuración para el PDF:', err);
    }

    return {
        config: _cacheConfigRepVentas || {
            NombreComercial: 'COMERCIALIZADORA DE ORO',
            Nit: '',
            Direccion: '',
            Ciudad: 'Riberalta - Beni',
            Telefono: '',
            MonedaSimbolo: 'Bs'
        },
        logo: _cacheLogoRepVentas
    };
}

async function generarPdfVentas() {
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
        const m = calcularMetricasVentas(datosReporte);

        const { jsPDF } = window.jspdf;
        // A4 Horizontal para dar espacio limpio a Peso, Precio/g, Total, Cobrado y Saldo
        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const margen = 14;

        // --- 1. ENCABEZADO COMERCIAL ---
        if (logo && logo.dataUrl) {
            const maxW = 24;
            const maxH = 18;
            const ratio = Math.min(maxW / logo.width, maxH / logo.height);
            doc.addImage(logo.dataUrl, 'PNG', margen, 9, logo.width * ratio, logo.height * ratio);
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text((config.NombreComercial || 'COMERCIALIZADORA DE ORO').toUpperCase(), pageWidth / 2, 14, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        const lineaInfo = [
            config.Nit ? `NIT: ${config.Nit}` : '',
            config.Direccion || '',
            config.Ciudad || '',
            config.Telefono ? `Tel: ${config.Telefono}` : ''
        ].filter(Boolean).join('  |  ');
        if (lineaInfo) {
            doc.text(lineaInfo, pageWidth / 2, 19, { align: 'center' });
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(180, 83, 9);
        doc.text('REPORTE GENERAL DE VENTAS DE ORO A EMPRESAS', pageWidth / 2, 26, { align: 'center' });

        doc.setDrawColor(180, 83, 9);
        doc.setLineWidth(0.5);
        doc.line(margen, 29, pageWidth - margen, 29);

        // --- 2. METADATOS DE FILTRO ---
        let y = 34;
        doc.setFontSize(8.2);
        doc.setTextColor(30, 41, 59);
        doc.setFont('helvetica', 'bold');
        doc.text(`Período: ${filtrosAplicados.fechaInicio} al ${filtrosAplicados.fechaFin}`, margen, y);
        doc.setFont('helvetica', 'normal');
        doc.text(`Emitido: ${obtenerFechaHoraActualStr()}`, pageWidth - margen, y, { align: 'right' });

        y += 4.5;
        doc.text(
            `Estado de Pago: ${filtrosAplicados.estado}   |   Empresa: ${filtrosAplicados.empresa}`,
            margen,
            y
        );

        // --- 3. CUADRO RESUMEN EJECUTIVO ---
        y += 4;
        doc.autoTable({
            startY: y,
            theme: 'grid',
            head: [['Ventas Activas', 'Total Oro (g)', 'Prom. Pond.', 'Total Vendido', 'Total Cobrado', 'Saldo por Cobrar']],
            body: [[
                `${m.activas}${m.anuladas > 0 ? ` (${m.anuladas} anul.)` : ''}`,
                `${formatearGramos(m.totalGramos)} g`,
                `${moneda} ${formatearBs(m.precioPromedio)}/g`,
                `${moneda} ${formatearBs(m.totalVendido)}`,
                `${moneda} ${formatearBs(m.totalCobrado)}`,
                `${moneda} ${formatearBs(m.totalSaldo)}`
            ]],
            headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59], fontSize: 7.8, halign: 'center', fontStyle: 'bold' },
            bodyStyles: { fontSize: 8.5, halign: 'center', fontStyle: 'bold', textColor: [15, 23, 42] },
            columnStyles: {
                4: { textColor: [22, 101, 52] },
                5: { textColor: m.totalSaldo > 0 ? [185, 28, 28] : [22, 101, 52] }
            },
            margin: { left: margen, right: margen }
        });

        y = doc.lastAutoTable.finalY + 5;

        // --- 4. TABLA DETALLADA ---
        const filasBody = datosReporte.map((v, idx) => {
            const esAnulada = v.Activo === false;
            const nitTxt = (v.EmpresaNit || '').trim() || 'S/N';
            const estadoTxt = esAnulada ? 'ANULADA' : (v.EstadoPago || 'Pendiente');

            return [
                idx + 1,
                v.CodigoVenta || '--',
                v.FechaVentaLocal || '--',
                `${v.EmpresaNombre || '--'}\nNIT: ${nitTxt}`,
                formatearGramos(v.CantidadGramos),
                formatearBs(v.PrecioGramo),
                formatearBs(v.TotalBs),
                formatearBs(v.TotalPagado),
                formatearBs(v.SaldoPendiente),
                estadoTxt
            ];
        });

        doc.autoTable({
            startY: y,
            theme: 'striped',
            head: [[
                '#', 'Código', 'Fecha Venta', 'Empresa / NIT',
                'Oro (g)', 'Precio/g', `Total (${moneda})`, `Cobrado`, `Saldo`, 'Estado'
            ]],
            body: filasBody,
            foot: [[
                '', 'TOTALES ACTIVAS', `${m.activas} reg.`, '',
                `${formatearGramos(m.totalGramos)} g`,
                '',
                formatearBs(m.totalVendido),
                formatearBs(m.totalCobrado),
                formatearBs(m.totalSaldo),
                ''
            ]],
            showFoot: 'lastPage',
            headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8, halign: 'center' },
            footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontSize: 8.2, fontStyle: 'bold' },
            styles: { fontSize: 7.8, cellPadding: 2, textColor: [30, 41, 59], valign: 'middle' },
            columnStyles: {
                0: { halign: 'center', cellWidth: 9 },
                1: { cellWidth: 26 },
                2: { cellWidth: 26 },
                3: { cellWidth: 62 },
                4: { halign: 'right', cellWidth: 22 },
                5: { halign: 'right', cellWidth: 22 },
                6: { halign: 'right', cellWidth: 26, fontStyle: 'bold' },
                7: { halign: 'right', cellWidth: 26 },
                8: { halign: 'right', cellWidth: 26, fontStyle: 'bold' },
                9: { halign: 'center', cellWidth: 24 }
            },
            didParseCell: function (data) {
                if (data.section === 'body') {
                    const rowData = datosReporte[data.row.index];
                    if (rowData && rowData.Activo === false) {
                        data.cell.styles.textColor = [185, 28, 28];
                        data.cell.styles.fillColor = [254, 242, 242];
                    } else if (rowData && Number(rowData.SaldoPendiente) > 0 && data.column.index === 8) {
                        data.cell.styles.textColor = [185, 28, 28];
                    } else if (rowData && Number(rowData.IdEstadoPago) === 3 && data.column.index === 9) {
                        data.cell.styles.textColor = [22, 101, 52];
                        data.cell.styles.fontStyle = 'bold';
                    }
                }
                if (data.section === 'foot' && (data.column.index === 4 || (data.column.index >= 6 && data.column.index <= 8))) {
                    data.cell.styles.halign = 'right';
                }
            },
            margin: { left: margen, right: margen, bottom: 20 }
        });

        // --- 5. BLOQUE DE FIRMAS ---
        let yFirmas = doc.lastAutoTable.finalY + 22;
        if (yFirmas > pageHeight - 24) {
            doc.addPage();
            yFirmas = 35;
        }

        doc.setDrawColor(100, 116, 139);
        doc.setLineWidth(0.3);
        doc.setFontSize(8.2);
        doc.setTextColor(30, 41, 59);

        const xIzqCentro = pageWidth * 0.28;
        const xDerCentro = pageWidth * 0.72;

        doc.line(xIzqCentro - 32, yFirmas, xIzqCentro + 32, yFirmas);
        doc.setFont('helvetica', 'bold');
        doc.text('ELABORADO POR', xIzqCentro, yFirmas + 4.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.text('Administración / Ventas', xIzqCentro, yFirmas + 8.5, { align: 'center' });

        doc.line(xDerCentro - 32, yFirmas, xDerCentro + 32, yFirmas);
        doc.setFont('helvetica', 'bold');
        doc.text('V° B° GERENCIA', xDerCentro, yFirmas + 4.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.text(config.NombreComercial || 'Gerencia General', xDerCentro, yFirmas + 8.5, { align: 'center' });

        // --- 6. PIE DE PÁGINA EN TODAS LAS HOJAS ---
        const totalPaginas = doc.internal.getNumberOfPages();
        for (let i = 1; i <= totalPaginas; i++) {
            doc.setPage(i);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(100, 116, 139);
            doc.text('Reporte generado por el Sistema de Gestión Comercial', margen, pageHeight - 10);
            doc.text(`Página ${i} de ${totalPaginas}`, pageWidth - margen, pageHeight - 10, { align: 'right' });
        }

        const pdfUrl = doc.output('bloburl');
        const ventana = window.open(pdfUrl, '_blank');
        if (!ventana) {
            Swal.fire({
                title: 'Reporte de Ventas listo',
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
        console.error('Error al generar PDF de ventas:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al generar el reporte PDF.' });
    } finally {
        $btn.prop('disabled', !datosReporte || datosReporte.length === 0);
    }
}