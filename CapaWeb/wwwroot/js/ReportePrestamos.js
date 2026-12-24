
let tablaData = null;
let datosReporte = [];
let filtrosAplicados = null;
let _cacheConfigRepPrestamos = null;
let _cacheLogoRepPrestamos = null;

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
    actualizarControlesSegunTipo();
    consultarReportePrestamos();

    $('#cboTipoReporte').on('change', function () {
        actualizarControlesSegunTipo();
    });

    $('#btnConsultar').on('click', function () {
        consultarReportePrestamos();
    });

    $('#btnGenerarPdf').on('click', function () {
        generarPdfPrestamos();
    });
});

function obtenerFechaHoraActualStr() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function actualizarControlesSegunTipo() {
    const esDeudores = $('#cboTipoReporte').val() === '2';

    if (esDeudores) {
        $('#grupoRangoFechas').addClass('opacity-50');
        $('#txtFechaInicio, #txtFechaFin').prop('disabled', true);
        if ($('#cboEstadoPago').val() === '3') {
            $('#cboEstadoPago').val('0');
        }
        $('#cboEstadoPago option[value="3"]').prop('disabled', true);
    } else {
        $('#grupoRangoFechas').removeClass('opacity-50');
        $('#txtFechaInicio, #txtFechaFin').prop('disabled', false);
        $('#cboEstadoPago option[value="3"]').prop('disabled', false);
    }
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

function obtenerBadgeEstado(idEstado, texto, activo) {
    if (activo === false) {
        return { clase: 'text-bg-danger', texto: 'Anulado' };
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
            emptyTable: 'No existen préstamos para los filtros seleccionados.',
            zeroRecords: 'No se encontraron coincidencias.'
        },
        columns: [
            {
                data: null,
                render: function (data, type, row) {
                    const codigo = row.CodigoPrestamo || '--';
                    const emision = row.FechaPrestamoLocal || '--';
                    const limite = row.FechaCancelacionStr || '--';
                    if (type !== 'display') return `${codigo} ${emision} ${limite}`;

                    const claseLim = row.EstaVencido && row.Activo !== false ? 'text-danger fw-semibold' : 'text-body-secondary';
                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-bold text-primary font-monospace text-nowrap">${escaparHtml(codigo)}</span>
                            <span class="small text-body-secondary text-nowrap">Emisión: ${escaparHtml(emision)}</span>
                            <span class="small ${claseLim} text-nowrap">Límite: ${escaparHtml(limite)}</span>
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
                    const cap = formatearBs(row.MontoCapital);
                    const int = formatearBs(row.MontoInteres);
                    if (type !== 'display') return `${cap} ${int}`;

                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-semibold text-nowrap">Cap.: Bs ${cap}</span>
                            <span class="small text-warning text-nowrap">Int.: Bs ${int}</span>
                        </div>`;
                }
            },
            {
                data: null,
                render: function (data, type, row) {
                    const tot = formatearBs(row.MontoTotal);
                    const abo = formatearBs(row.TotalAbonado);
                    if (type !== 'display') return `${tot} ${abo}`;

                    const claseTot = row.Activo === false ? 'text-decoration-line-through text-body-secondary' : '';
                    return `
                        <div class="d-flex flex-column">
                            <span class="fw-bold ${claseTot} text-nowrap">Bs ${tot}</span>
                            <span class="small text-success text-nowrap">Abon.: Bs ${abo}</span>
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

                    const vencidoHtml = (row.EstaVencido && row.Activo !== false)
                        ? '<span class="badge rounded-pill text-bg-danger px-2 py-1" style="font-size: 0.7rem;">Vencido</span>'
                        : '';

                    return `
                        <div class="d-flex flex-column align-items-start gap-1">
                            <span class="fw-bold ${claseSaldo} text-nowrap">Bs ${formatearBs(saldo)}</span>
                            <div class="d-flex flex-wrap gap-1">
                                <span class="badge rounded-pill ${badge.clase} px-2 py-1" style="font-size: 0.72rem;">
                                    ${escaparHtml(badge.texto)}
                                </span>
                                ${vencidoHtml}
                            </div>
                        </div>`;
                }
            }
        ]
    });
}

function calcularMetricasPrestamos(lista) {
    let activos = 0;
    let anulados = 0;
    let vencidos = 0;
    let totalCapital = 0;
    let totalInteres = 0;
    let totalGeneral = 0;
    let totalAbonado = 0;
    let totalSaldo = 0;

    (lista || []).forEach(p => {
        if (p.Activo === false) {
            anulados++;
            return;
        }
        activos++;
        if (p.EstaVencido) vencidos++;
        totalCapital += Number(p.MontoCapital) || 0;
        totalInteres += Number(p.MontoInteres) || 0;
        totalGeneral += Number(p.MontoTotal) || 0;
        totalAbonado += Number(p.TotalAbonado) || 0;
        totalSaldo += Number(p.SaldoPendiente) || 0;
    });

    return { activos, anulados, vencidos, totalCapital, totalInteres, totalGeneral, totalAbonado, totalSaldo };
}

function actualizarResumenVista(lista) {
    const m = calcularMetricasPrestamos(lista);

    $('#lblTotalRegistros').text(m.activos);
    $('#lblTotalGeneral').text(`Bs ${formatearBs(m.totalGeneral)}`);
    $('#lblTotalAbonado').text(`Bs ${formatearBs(m.totalAbonado)}`);
    $('#lblTotalSaldo').text(`Bs ${formatearBs(m.totalSaldo)}`);
    $('#lblResumenCapital').text(`Bs ${formatearBs(m.totalCapital)}`);
    $('#lblResumenInteres').text(`Bs ${formatearBs(m.totalInteres)}`);
    $('#lblResumenVencidos').text(m.vencidos);

    $('#btnGenerarPdf').prop('disabled', !lista || lista.length === 0);
}

async function consultarReportePrestamos() {
    const tipoReporte = $('#cboTipoReporte').val();
    const esDeudores = tipoReporte === '2';

    let fIni = null;
    let fFin = null;

    if (!esDeudores) {
        fIni = $('#txtFechaInicio').val().trim();
        fFin = $('#txtFechaFin').val().trim();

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
    }

    const idEstadoPago = parseInt($('#cboEstadoPago').val(), 10) || 0;
    const estadoTexto = $('#cboEstadoPago option:selected').text() || 'Todos';
    const idCliente = parseInt($('#cboBuscarCliente').val(), 10) || 0;
    const clienteTexto = idCliente > 0 ? ($('#cboBuscarCliente').find(':selected').text() || 'Seleccionado') : 'Todos';
    const incluirAnulados = $('#chkIncluirAnulados').is(':checked');

    const payload = {
        FechaInicioStr: fIni,
        FechaFinStr: fFin,
        IdCliente: idCliente,
        IdEstadoPago: idEstadoPago,
        SoloDeudores: esDeudores,
        Buscar: null,
        SoloActivos: !incluirAnulados
    };

    const $card = $('#cardResultado');
    const $btn = $('#btnConsultar');

    $btn.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Prestamos/Listar', {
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
            Toast.fire({ icon: resp?.Valor || 'warning', title: resp?.Mensaje || 'No fue posible consultar los préstamos.' });
            return;
        }

        datosReporte = resp.Data || [];
        filtrosAplicados = {
            esDeudores,
            periodo: esDeudores ? 'Histórico completo (Solo Deudores)' : `${fIni} al ${fFin}`,
            estado: estadoTexto,
            cliente: clienteTexto,
            incluirAnulados
        };

        actualizarResumenVista(datosReporte);
        tablaData.clear().rows.add(datosReporte).draw();
    } catch (err) {
        console.error('Error al consultar reporte de préstamos:', err);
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
    if (_cacheConfigRepPrestamos) {
        return { config: _cacheConfigRepPrestamos, logo: _cacheLogoRepPrestamos };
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
                _cacheConfigRepPrestamos = json.Data;
                _cacheLogoRepPrestamos = await cargarImagenPngReporte(json.Data.LogoMostrar || '');
            }
        }
    } catch (err) {
        console.warn('No se pudo cargar la configuración para el PDF:', err);
    }

    return {
        config: _cacheConfigRepPrestamos || {
            NombreComercial: 'COMERCIALIZADORA DE ORO',
            Nit: '',
            Direccion: '',
            Ciudad: 'Riberalta - Beni',
            Telefono: '',
            MonedaSimbolo: 'Bs'
        },
        logo: _cacheLogoRepPrestamos
    };
}

async function generarPdfPrestamos() {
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
        const m = calcularMetricasPrestamos(datosReporte);

        const { jsPDF } = window.jspdf;
        // Horizontal (Landscape) para mostrar cómodamente Capital, Interés, Total, Abonado y Saldo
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

        const tituloReporte = filtrosAplicados.esDeudores
            ? 'REPORTE DE CARTERA DE DEUDORES (PRÉSTAMOS PENDIENTES)'
            : 'REPORTE GENERAL DE PRÉSTAMOS';

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(30, 58, 138);
        doc.text(tituloReporte, pageWidth / 2, 26, { align: 'center' });

        doc.setDrawColor(30, 58, 138);
        doc.setLineWidth(0.5);
        doc.line(margen, 29, pageWidth - margen, 29);

        // --- 2. METADATOS DE FILTRO ---
        let y = 34;
        doc.setFontSize(8.2);
        doc.setTextColor(30, 41, 59);
        doc.setFont('helvetica', 'bold');
        doc.text(`Alcance: ${filtrosAplicados.periodo}`, margen, y);
        doc.setFont('helvetica', 'normal');
        doc.text(`Emitido: ${obtenerFechaHoraActualStr()}`, pageWidth - margen, y, { align: 'right' });

        y += 4.5;
        doc.text(
            `Estado: ${filtrosAplicados.estado}   |   Cliente: ${filtrosAplicados.cliente}`,
            margen,
            y
        );

        // --- 3. CUADRO RESUMEN EJECUTIVO ---
        y += 4;
        doc.autoTable({
            startY: y,
            theme: 'grid',
            head: [['Préstamos Activos', 'Vencidos', 'Capital Prestado', 'Interés Acordado', 'Total General', 'Total Abonado', 'Saldo Pendiente']],
            body: [[
                `${m.activos}${m.anulados > 0 ? ` (${m.anulados} anul.)` : ''}`,
                String(m.vencidos),
                `${moneda} ${formatearBs(m.totalCapital)}`,
                `${moneda} ${formatearBs(m.totalInteres)}`,
                `${moneda} ${formatearBs(m.totalGeneral)}`,
                `${moneda} ${formatearBs(m.totalAbonado)}`,
                `${moneda} ${formatearBs(m.totalSaldo)}`
            ]],
            headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59], fontSize: 7.8, halign: 'center', fontStyle: 'bold' },
            bodyStyles: { fontSize: 8.5, halign: 'center', fontStyle: 'bold', textColor: [15, 23, 42] },
            columnStyles: {
                1: { textColor: m.vencidos > 0 ? [185, 28, 28] : [15, 23, 42] },
                5: { textColor: [22, 101, 52] },
                6: { textColor: m.totalSaldo > 0 ? [185, 28, 28] : [22, 101, 52] }
            },
            margin: { left: margen, right: margen }
        });

        y = doc.lastAutoTable.finalY + 5;

        // --- 4. TABLA DETALLADA ---
        const filasBody = datosReporte.map((p, idx) => {
            const esAnulado = p.Activo === false;
            const estadoTxt = esAnulado
                ? 'ANULADO'
                : `${p.EstadoPago || 'Pendiente'}${p.EstaVencido ? '\n(Vencido)' : ''}`;

            return [
                idx + 1,
                p.CodigoPrestamo || '--',
                `${p.FechaPrestamoLocal || '--'}\nLím: ${p.FechaCancelacionStr || '--'}`,
                `${p.ClienteNombre || '--'}\nCI: ${p.ClienteCi || '--'}${p.ClienteCelular ? ` | Cel: ${p.ClienteCelular}` : ''}`,
                formatearBs(p.MontoCapital),
                formatearBs(p.MontoInteres),
                formatearBs(p.MontoTotal),
                formatearBs(p.TotalAbonado),
                formatearBs(p.SaldoPendiente),
                estadoTxt
            ];
        });

        doc.autoTable({
            startY: y,
            theme: 'striped',
            head: [[
                '#', 'Código', 'Emisión / Límite', 'Cliente / Contacto',
                `Capital`, `Interés`, `Total (${moneda})`, `Abonado`, `Saldo`, 'Estado'
            ]],
            body: filasBody,
            foot: [[
                '', 'TOTALES ACTIVOS', `${m.activos} reg.`, '',
                formatearBs(m.totalCapital),
                formatearBs(m.totalInteres),
                formatearBs(m.totalGeneral),
                formatearBs(m.totalAbonado),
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
                2: { cellWidth: 32 },
                3: { cellWidth: 64 },
                4: { halign: 'right', cellWidth: 23 },
                5: { halign: 'right', cellWidth: 22 },
                6: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
                7: { halign: 'right', cellWidth: 23 },
                8: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
                9: { halign: 'center', cellWidth: 22 }
            },
            didParseCell: function (data) {
                if (data.section === 'body') {
                    const rowData = datosReporte[data.row.index];
                    if (rowData && rowData.Activo === false) {
                        data.cell.styles.textColor = [185, 28, 28];
                        data.cell.styles.fillColor = [254, 242, 242];
                    } else if (rowData && rowData.EstaVencido && data.column.index === 9) {
                        data.cell.styles.textColor = [185, 28, 28];
                        data.cell.styles.fontStyle = 'bold';
                    } else if (rowData && Number(rowData.SaldoPendiente) > 0 && data.column.index === 8) {
                        data.cell.styles.textColor = [185, 28, 28];
                    }
                }
                if (data.section === 'foot' && data.column.index >= 4 && data.column.index <= 8) {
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
        doc.text('Operador / Responsable de Cartera', xIzqCentro, yFirmas + 8.5, { align: 'center' });

        doc.line(xDerCentro - 32, yFirmas, xDerCentro + 32, yFirmas);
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
            doc.text('Reporte generado por el Sistema de Gestión Comercial', margen, pageHeight - 10);
            doc.text(`Página ${i} de ${totalPaginas}`, pageWidth - margen, pageHeight - 10, { align: 'right' });
        }

        const pdfUrl = doc.output('bloburl');
        const ventana = window.open(pdfUrl, '_blank');
        if (!ventana) {
            Swal.fire({
                title: 'Reporte de Préstamos listo',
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
        console.error('Error al generar PDF de préstamos:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al generar el reporte PDF.' });
    } finally {
        $btn.prop('disabled', !datosReporte || datosReporte.length === 0);
    }
}