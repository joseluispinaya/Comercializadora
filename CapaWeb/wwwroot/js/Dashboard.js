

let datosDashboard = null;
let chartOro = null;
let chartPrestamos = null;
let chartCartera = null;
let _cacheConfigDash = null;
let _cacheLogoDash = null;

$(function () {
    cargarDashboard();

    $('#btnActualizarDashboard').on('click', function () {
        cargarDashboard();
    });

    $('#btnExportarDashboardPdf').on('click', function () {
        exportarDashboardPdf();
    });

    // Re-colorear ejes/leyendas de Chart.js al alternar Modo Oscuro/Claro
    $('#theme-toggle').on('change', function () {
        if (datosDashboard) {
            setTimeout(() => renderizarGraficos(datosDashboard), 50);
        }
    });
});

function esModoOscuroActual() {
    return document.documentElement.getAttribute('data-bs-theme') === 'dark';
}

function obtenerPaletaChart(forzarClaro = false) {
    const oscuro = !forzarClaro && esModoOscuroActual();
    return {
        texto: oscuro ? '#cbd5e1' : '#334155',
        grilla: oscuro ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)',
        bordeDona: oscuro ? '#150b3e' : '#ffffff'
    };
}

function obtenerHoraCortaActual() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function cargarDashboard() {
    const $contenedor = $('#contenedorDashboard');
    const $btnAct = $('#btnActualizarDashboard');

    $btnAct.prop('disabled', true);
    $contenedor.LoadingOverlay('show');

    try {
        const response = await fetch('/Home/ObtenerResumenDashboard', {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'Solo un Administrador puede ver el Dashboard.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        if (!resp || !resp.Estado || !resp.Data) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No fue posible cargar el resumen del Dashboard.'
            });
            return;
        }

        datosDashboard = resp.Data;
        renderizarKpis(datosDashboard.Kpis);
        renderizarGraficos(datosDashboard);
        renderizarTablaPrestamosAlerta(datosDashboard.PrestamosAlerta || []);
        renderizarTablaVentasPendientes(datosDashboard.VentasPendientes || []);

        $('#lblUltimaActualizacion').text(`Act.: ${obtenerHoraCortaActual()}`);
        $('#btnExportarDashboardPdf').prop('disabled', false);
    } catch (err) {
        console.error('Error al cargar Dashboard:', err);
        Toast.fire({ icon: 'error', title: 'Error de comunicación al cargar el Dashboard.' });
    } finally {
        $contenedor.LoadingOverlay('hide');
        $btnAct.prop('disabled', false);
    }
}

function renderizarKpis(k) {
    if (!k) return;

    // KPI 1: Stock y precio
    $('#lblKpiPrecioVigente').text(`Bs ${formatearBs(k.PrecioOroVigente)}/g`);
    $('#lblKpiStockGramos').text(`${formatearGramos(k.StockDisponibleGramos)} g`);
    $('#lblKpiValorStock').text(`Bs ${formatearBs(k.ValorEstimadoStockBs)}`);
    $('#lblKpiTotalCompGramos').text(`${formatearGramos(k.TotalGramosComprados)} g`);
    $('#lblKpiTotalVendGramos').text(`${formatearGramos(k.TotalGramosVendidos)} g`);

    // KPI 2: Compras de hoy
    $('#lblKpiComprasHoyCant').text(k.ComprasHoyCantidad || 0);
    $('#lblKpiComprasHoyBs').text(`Bs ${formatearBs(k.ComprasHoyTotalBs)}`);
    $('#lblKpiComprasHoyGramos').text(`${formatearGramos(k.ComprasHoyGramos)} g`);
    $('#lblKpiVentasHoyGramos').text(`${formatearGramos(k.VentasHoyGramos)} g`);

    // KPI 3: Cartera de préstamos
    $('#lblKpiPrestamosSaldo').text(`Bs ${formatearBs(k.PrestamosSaldoPorCobrar)}`);
    $('#lblKpiPrestamosActivos').text(k.PrestamosActivosCantidad || 0);
    $('#lblKpiAbonosHoy').text(`Bs ${formatearBs(k.AbonosPrestamoHoyBs)}`);

    const vencidos = Number(k.PrestamosVencidosCantidad) || 0;
    if (vencidos > 0) {
        $('#lblKpiVencidosCant').text(vencidos);
        $('#badgeKpiVencidos').removeClass('d-none');
    } else {
        $('#badgeKpiVencidos').addClass('d-none');
    }

    // KPI 4: Cuentas por cobrar ventas
    $('#lblKpiVentasPendCant').text(k.VentasPorCobrarCantidad || 0);
    $('#lblKpiVentasSaldo').text(`Bs ${formatearBs(k.VentasSaldoPorCobrar)}`);
    $('#lblKpiCobrosVentaHoy').text(`Bs ${formatearBs(k.CobrosVentaHoyBs)}`);
    $('#lblKpiVentasHoyBs').text(`Bs ${formatearBs(k.VentasHoyTotalBs)}`);

    // Pulso de caja del día
    $('#lblPulsoIngresos').text(`Bs ${formatearBs(k.IngresosHoyBs)}`);
    $('#lblPulsoEgresos').text(`Bs ${formatearBs(k.EgresosHoyBs)}`);

    const neto = Number(k.BalanceNetoHoyBs) || 0;
    const prefijo = neto > 0 ? '+' : '';
    $('#lblPulsoNeto')
        .text(`${prefijo}Bs ${formatearBs(neto)}`)
        .removeClass('text-success text-danger text-body-secondary')
        .addClass(neto > 0 ? 'text-success' : (neto < 0 ? 'text-danger' : 'text-body-secondary'));

    $('#lblPulsoCarteraTotal').text(`Bs ${formatearBs(k.TotalPorCobrarGeneralBs)}`);
}

function renderizarGraficos(data) {
    if (typeof Chart === 'undefined') return;

    const paleta = obtenerPaletaChart(false);
    const serie = Array.isArray(data.SerieUltimos7Dias) ? data.SerieUltimos7Dias : [];
    const k = data.Kpis || {};

    const etiquetas = serie.map(d => d.FechaEtiqueta);
    const comprasGramos = serie.map(d => Number(d.ComprasGramos) || 0);
    const ventasGramos = serie.map(d => Number(d.VentasGramos) || 0);
    const comprasBs = serie.map(d => Number(d.ComprasBs) || 0);
    const ventasBs = serie.map(d => Number(d.VentasBs) || 0);

    const prestamosCapBs = serie.map(d => Number(d.PrestamosCapitalBs) || 0);
    const abonosBs = serie.map(d => Number(d.AbonosPrestamosBs) || 0);

    // 1. Gráfico Compras vs Ventas de Oro (Gramos)
    if (chartOro) chartOro.destroy();
    const ctxOro = document.getElementById('chartOro7Dias').getContext('2d');
    chartOro = new Chart(ctxOro, {
        type: 'bar',
        data: {
            labels: etiquetas,
            datasets: [
                {
                    label: 'Compras (g)',
                    data: comprasGramos,
                    backgroundColor: 'rgba(245, 158, 11, 0.85)',
                    borderColor: '#d97706',
                    borderWidth: 1,
                    borderRadius: 6
                },
                {
                    label: 'Ventas (g)',
                    data: ventasGramos,
                    backgroundColor: 'rgba(16, 185, 129, 0.85)',
                    borderColor: '#059669',
                    borderWidth: 1,
                    borderRadius: 6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: paleta.texto, boxWidth: 12 } },
                tooltip: {
                    callbacks: {
                        label: (ctx) => {
                            const idx = ctx.dataIndex;
                            const montoBs = ctx.datasetIndex === 0 ? comprasBs[idx] : ventasBs[idx];
                            return `${ctx.dataset.label}: ${formatearGramos(ctx.parsed.y)} g (Bs ${formatearBs(montoBs)})`;
                        }
                    }
                }
            },
            scales: {
                x: { ticks: { color: paleta.texto }, grid: { display: false } },
                y: {
                    beginAtZero: true,
                    ticks: { color: paleta.texto },
                    grid: { color: paleta.grilla }
                }
            }
        }
    });

    // 2. Gráfico Préstamos Otorgados vs Abonos Cobrados (Bs)
    if (chartPrestamos) chartPrestamos.destroy();
    const ctxPres = document.getElementById('chartPrestamos7Dias').getContext('2d');
    chartPrestamos = new Chart(ctxPres, {
        type: 'line',
        data: {
            labels: etiquetas,
            datasets: [
                {
                    label: 'Prestado (Capital Bs)',
                    data: prestamosCapBs,
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.14)',
                    fill: true,
                    tension: 0.35,
                    pointRadius: 4
                },
                {
                    label: 'Abonos Recibidos (Bs)',
                    data: abonosBs,
                    borderColor: '#0d6efd',
                    backgroundColor: 'rgba(13, 110, 253, 0.14)',
                    fill: true,
                    tension: 0.35,
                    pointRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: paleta.texto, boxWidth: 12 } },
                tooltip: {
                    callbacks: {
                        label: (ctx) => `${ctx.dataset.label}: Bs ${formatearBs(ctx.parsed.y)}`
                    }
                }
            },
            scales: {
                x: { ticks: { color: paleta.texto }, grid: { display: false } },
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: paleta.texto,
                        callback: (val) => `Bs ${Number(val).toLocaleString('en-US')}`
                    },
                    grid: { color: paleta.grilla }
                }
            }
        }
    });

    // 3. Gráfico Doughnut: Cartera por Cobrar (Préstamos vs Ventas)
    if (chartCartera) chartCartera.destroy();
    const ctxCart = document.getElementById('chartCartera').getContext('2d');
    const saldoPres = Number(k.PrestamosSaldoPorCobrar) || 0;
    const saldoVent = Number(k.VentasSaldoPorCobrar) || 0;
    const sinCartera = saldoPres <= 0 && saldoVent <= 0;

    chartCartera = new Chart(ctxCart, {
        type: 'doughnut',
        data: {
            labels: sinCartera ? ['Sin cartera pendiente'] : ['Préstamos Clientes', 'Ventas Empresas'],
            datasets: [{
                data: sinCartera ? [1] : [saldoPres, saldoVent],
                backgroundColor: sinCartera ? ['#94a3b8'] : ['#dc3545', '#198754'],
                borderColor: paleta.bordeDona,
                borderWidth: 3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: paleta.texto, boxWidth: 12, padding: 12 }
                },
                tooltip: {
                    callbacks: {
                        label: (ctx) => sinCartera
                            ? 'Bs 0.00 pendiente'
                            : `${ctx.label}: Bs ${formatearBs(ctx.parsed)}`
                    }
                }
            }
        }
    });
}

function renderizarTablaPrestamosAlerta(lista) {
    const $tbody = $('#tbodyPrestamosAlerta');

    if (!lista.length) {
        $tbody.html(`
            <tr>
                <td colspan="3" class="text-center text-body-secondary py-4">
                    <i class="fas fa-check-circle text-success me-1"></i>No hay préstamos pendientes de cobro.
                </td>
            </tr>`);
        return;
    }

    const filas = lista.map(p => {
        const dias = Number(p.DiasRestantes);
        let badgeTiempo = '';
        if (dias < 0) {
            badgeTiempo = `<span class="badge rounded-pill text-bg-danger">Vencido (${Math.abs(dias)} d)</span>`;
        } else if (dias === 0) {
            badgeTiempo = '<span class="badge rounded-pill text-bg-warning">Vence hoy</span>';
        } else {
            badgeTiempo = `<span class="badge rounded-pill text-bg-info">En ${dias} d</span>`;
        }

        return `
            <tr>
                <td>
                    <div class="fw-bold text-primary font-monospace">${escaparHtml(p.CodigoPrestamo)}</div>
                    <div class="fw-semibold text-truncate" style="max-width: 190px;" title="${escaparHtml(p.ClienteNombre)}">
                        ${escaparHtml(p.ClienteNombre)}
                    </div>
                    <div class="small text-body-secondary">CI: ${escaparHtml(p.ClienteCi || '--')}</div>
                </td>
                <td class="text-nowrap">
                    <div class="small fw-semibold">${escaparHtml(p.FechaCancelacionStr)}</div>
                    ${badgeTiempo}
                </td>
                <td class="text-end text-nowrap">
                    <div class="fw-bold text-danger">Bs ${formatearBs(p.SaldoPendiente)}</div>
                    <span class="small text-body-secondary">${escaparHtml(p.EstadoPago)}</span>
                </td>
            </tr>`;
    }).join('');

    $tbody.html(filas);
}

function renderizarTablaVentasPendientes(lista) {
    const $tbody = $('#tbodyVentasPendientes');

    if (!lista.length) {
        $tbody.html(`
            <tr>
                <td colspan="3" class="text-center text-body-secondary py-4">
                    <i class="fas fa-check-circle text-success me-1"></i>No hay ventas pendientes de cobro a empresas.
                </td>
            </tr>`);
        return;
    }

    const filas = lista.map(v => {
        const badgeEstado = (v.EstadoPago || '').toLowerCase() === 'parcial'
            ? '<span class="badge rounded-pill text-bg-info">Parcial</span>'
            : '<span class="badge rounded-pill text-bg-warning">Pendiente</span>';

        return `
            <tr>
                <td>
                    <div class="fw-bold text-primary font-monospace">${escaparHtml(v.CodigoVenta)}</div>
                    <div class="fw-semibold text-truncate" style="max-width: 190px;" title="${escaparHtml(v.EmpresaNombre)}">
                        ${escaparHtml(v.EmpresaNombre)}
                    </div>
                    <div class="small text-body-secondary">${escaparHtml(v.FechaVentaStr)}</div>
                </td>
                <td class="text-nowrap">
                    <div class="small fw-semibold text-warning">${formatearGramos(v.CantidadGramos)} g</div>
                    ${badgeEstado}
                </td>
                <td class="text-end text-nowrap">
                    <div class="fw-bold text-danger">Bs ${formatearBs(v.SaldoPendiente)}</div>
                    <div class="small text-body-secondary">de Bs ${formatearBs(v.TotalBs)}</div>
                </td>
            </tr>`;
    }).join('');

    $tbody.html(filas);
}

// ============================================================================
// EXPORTACIÓN PDF EJECUTIVO CON GRÁFICOS INCRUSTADOS (SOLUCIONA MODO OSCURO)
// ============================================================================

function aplicarPaletaTemporalChart(chart, paleta) {
    if (!chart) return;
    if (chart.options.plugins?.legend?.labels) {
        chart.options.plugins.legend.labels.color = paleta.texto;
    }
    if (chart.options.scales?.x?.ticks) {
        chart.options.scales.x.ticks.color = paleta.texto;
    }
    if (chart.options.scales?.y?.ticks) {
        chart.options.scales.y.ticks.color = paleta.texto;
    }
    if (chart.options.scales?.y?.grid) {
        chart.options.scales.y.grid.color = paleta.grilla;
    }
    if (chart.config.type === 'doughnut' && chart.data.datasets?.[0]) {
        chart.data.datasets[0].borderColor = paleta.bordeDona;
    }
    chart.update('none');
}

function capturarChartConFondoBlanco(chart) {
    if (!chart || !chart.canvas) return null;

    const paletaOriginal = obtenerPaletaChart(false);
    const paletaClara = obtenerPaletaChart(true);

    // 1. Pasar temporalmente a paleta clara para que los ejes/textos sean oscuros en el PDF
    if (esModoOscuroActual()) {
        aplicarPaletaTemporalChart(chart, paletaClara);
    }

    // 2. Copiar sobre un canvas temporal con fondo blanco sólido
    const src = chart.canvas;
    const tmp = document.createElement('canvas');
    tmp.width = src.width;
    tmp.height = src.height;
    const ctx = tmp.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, tmp.width, tmp.height);
    ctx.drawImage(src, 0, 0);
    const dataUrl = tmp.toDataURL('image/png', 1.0);

    // 3. Restaurar inmediatamente los colores originales del tema en pantalla
    if (esModoOscuroActual()) {
        aplicarPaletaTemporalChart(chart, paletaOriginal);
    }

    return { dataUrl, width: tmp.width, height: tmp.height };
}

function cargarLogoDashPng(url) {
    return new Promise((resolve) => {
        if (!url || url.toLowerCase().includes('no-image.png')) {
            resolve(null);
            return;
        }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () {
            try {
                const c = document.createElement('canvas');
                c.width = img.naturalWidth || img.width;
                c.height = img.naturalHeight || img.height;
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, c.width, c.height);
                ctx.drawImage(img, 0, 0);
                resolve({ dataUrl: c.toDataURL('image/png'), width: c.width, height: c.height });
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = url;
    });
}

async function obtenerConfigComercialDash() {
    if (_cacheConfigDash) {
        return { config: _cacheConfigDash, logo: _cacheLogoDash };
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
                _cacheConfigDash = json.Data;
                _cacheLogoDash = await cargarLogoDashPng(json.Data.LogoMostrar || '');
            }
        }
    } catch (err) {
        console.warn('No se pudo cargar la configuración para el PDF del Dashboard:', err);
    }

    return {
        config: _cacheConfigDash || {
            NombreComercial: 'COMERCIALIZADORA DE ORO',
            Nit: '',
            Direccion: '',
            Ciudad: 'Riberalta - Beni',
            Telefono: '',
            MonedaSimbolo: 'Bs'
        },
        logo: _cacheLogoDash
    };
}

async function exportarDashboardPdf() {
    if (!datosDashboard || !datosDashboard.Kpis) {
        Toast.fire({ icon: 'warning', title: 'No hay datos cargados para generar el reporte.' });
        return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
        Toast.fire({ icon: 'error', title: 'No se cargó la librería jsPDF.' });
        return;
    }

    const $btn = $('#btnExportarDashboardPdf');
    $btn.prop('disabled', true);

    try {
        const datosComercial = await obtenerConfigComercialDash();
        if (!datosComercial) return;

        const { config, logo } = datosComercial;
        const moneda = (config.MonedaSimbolo || 'Bs').trim();
        const k = datosDashboard.Kpis;

        // Capturar los 3 gráficos como PNG nítidos con fondo blanco
        const imgOro = capturarChartConFondoBlanco(chartOro);
        const imgPres = capturarChartConFondoBlanco(chartPrestamos);
        const imgCart = capturarChartConFondoBlanco(chartCartera);

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const margen = 14;
        const anchoUtil = pageWidth - (margen * 2);

        // --- 1. ENCABEZADO COMERCIAL ---
        if (logo && logo.dataUrl) {
            const ratio = Math.min(24 / logo.width, 19 / logo.height);
            doc.addImage(logo.dataUrl, 'PNG', margen, 10, logo.width * ratio, logo.height * ratio);
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text((config.NombreComercial || 'COMERCIALIZADORA DE ORO').toUpperCase(), pageWidth / 2, 15, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(71, 85, 105);
        const lineaInfo = [
            config.Nit ? `NIT: ${config.Nit}` : '',
            config.Ciudad || '',
            config.Telefono ? `Tel: ${config.Telefono}` : ''
        ].filter(Boolean).join('  |  ');
        if (lineaInfo) doc.text(lineaInfo, pageWidth / 2, 20, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(30, 58, 138);
        doc.text('REPORTE EJECUTIVO DEL DASHBOARD GERENCIAL', pageWidth / 2, 27, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(`Emitido: ${obtenerHoraCortaActual()}`, pageWidth - margen, 32, { align: 'right' });

        doc.setDrawColor(30, 58, 138);
        doc.setLineWidth(0.5);
        doc.line(margen, 34, pageWidth - margen, 34);

        // --- 2. RESUMEN DE INDICADORES CLAVE ---
        let y = 39;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text('1. INDICADORES GENERALES Y FLUJO DEL DÍA', margen, y);

        doc.autoTable({
            startY: y + 2.5,
            theme: 'grid',
            head: [['Indicador', 'Valor', 'Indicador', 'Valor']],
            body: [
                ['Stock Disponible de Oro', `${formatearGramos(k.StockDisponibleGramos)} g`, 'Precio Oro Vigente', `${moneda} ${formatearBs(k.PrecioOroVigente)} / g`],
                ['Valor Estimado Stock', `${moneda} ${formatearBs(k.ValorEstimadoStockBs)}`, 'Compras de Hoy', `${formatearGramos(k.ComprasHoyGramos)} g (${moneda} ${formatearBs(k.ComprasHoyTotalBs)})`],
                ['Préstamos por Cobrar', `${moneda} ${formatearBs(k.PrestamosSaldoPorCobrar)} (${k.PrestamosActivosCantidad} act.)`, 'Préstamos Vencidos', `${k.PrestamosVencidosCantidad} préstamo(s)`],
                ['Ventas por Cobrar', `${moneda} ${formatearBs(k.VentasSaldoPorCobrar)} (${k.VentasPorCobrarCantidad} pend.)`, 'Cartera Total por Cobrar', `${moneda} ${formatearBs(k.TotalPorCobrarGeneralBs)}`],
                ['Ingresos de Hoy', `${moneda} ${formatearBs(k.IngresosHoyBs)}`, 'Egresos de Hoy', `${moneda} ${formatearBs(k.EgresosHoyBs)}`]
            ],
            headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8 },
            styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
            columnStyles: {
                0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 42 },
                1: { halign: 'right', cellWidth: 49 },
                2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 42 },
                3: { halign: 'right', cellWidth: 49 }
            },
            margin: { left: margen, right: margen }
        });

        y = doc.lastAutoTable.finalY + 7;

        // --- 3. GRÁFICOS ESTADÍSTICOS (IMÁGENES) ---
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text('2. COMPORTAMIENTO DE LOS ÚLTIMOS 7 DÍAS Y CARTERA', margen, y);
        y += 4;

        const anchoMedio = (anchoUtil - 6) / 2;
        const altoGraficoFila1 = 56;

        // Fila 1 de gráficos: Oro 7 días (Izquierda) + Préstamos 7 días (Derecha)
        if (imgOro) {
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(margen, y, anchoMedio, altoGraficoFila1 + 7, 2, 2);
            doc.setFontSize(8);
            doc.setTextColor(51, 65, 85);
            doc.text('Compras vs. Ventas de Oro (g)', margen + (anchoMedio / 2), y + 4.5, { align: 'center' });
            doc.addImage(imgOro.dataUrl, 'PNG', margen + 2, y + 6.5, anchoMedio - 4, altoGraficoFila1 - 1);
        }

        if (imgPres) {
            const xDer = margen + anchoMedio + 6;
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(xDer, y, anchoMedio, altoGraficoFila1 + 7, 2, 2);
            doc.setFontSize(8);
            doc.setTextColor(51, 65, 85);
            doc.text('Préstamos Otorgados vs. Abonos (Bs)', xDer + (anchoMedio / 2), y + 4.5, { align: 'center' });
            doc.addImage(imgPres.dataUrl, 'PNG', xDer + 2, y + 6.5, anchoMedio - 4, altoGraficoFila1 - 1);
        }

        y += altoGraficoFila1 + 11;

        // Fila 2: Doughnut Cartera (Izquierda) + Tabla resumen 7 días (Derecha)
        const altoFila2 = 58;
        if (imgCart) {
            const anchoDona = 62;
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(margen, y, anchoDona, altoFila2, 2, 2);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(51, 65, 85);
            doc.text('Distribución Cartera por Cobrar', margen + (anchoDona / 2), y + 4.5, { align: 'center' });
            doc.addImage(imgCart.dataUrl, 'PNG', margen + 3, y + 6.5, anchoDona - 6, altoFila2 - 9);
        }

        const serie = datosDashboard.SerieUltimos7Dias || [];
        doc.autoTable({
            startY: y,
            theme: 'striped',
            head: [['Día', 'Comp.(g)', 'Vent.(g)', 'Prést.(Bs)', 'Abonos(Bs)']],
            body: serie.map(d => [
                d.FechaEtiqueta,
                formatearGramos(d.ComprasGramos),
                formatearGramos(d.VentasGramos),
                formatearBs(d.PrestamosCapitalBs),
                formatearBs(d.AbonosPrestamosBs)
            ]),
            headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 7.2, halign: 'center' },
            styles: { fontSize: 7.2, cellPadding: 1.5, textColor: [30, 41, 59] },
            columnStyles: {
                0: { halign: 'center', cellWidth: 16 },
                1: { halign: 'right' },
                2: { halign: 'right' },
                3: { halign: 'right' },
                4: { halign: 'right' }
            },
            margin: { left: margen + 66, right: margen }
        });

        y = Math.max(y + altoFila2, doc.lastAutoTable.finalY) + 7;

        // --- 4. ALERTAS DE CARTERA (PRÉSTAMOS Y VENTAS PENDIENTES) ---
        if (y > pageHeight - 55) {
            doc.addPage();
            y = 18;
        }

        const alertasPres = datosDashboard.PrestamosAlerta || [];
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text('3. PRÉSTAMOS VENCIDOS O PRÓXIMOS A VENCER (TOP 6)', margen, y);

        doc.autoTable({
            startY: y + 2.5,
            theme: 'striped',
            head: [['Código', 'Cliente', 'C.I.', 'Fecha Límite', 'Situación', `Saldo (${moneda})`]],
            body: alertasPres.length
                ? alertasPres.map(p => [
                    p.CodigoPrestamo,
                    p.ClienteNombre,
                    p.ClienteCi || '--',
                    p.FechaCancelacionStr,
                    p.DiasRestantes < 0 ? `Vencido (${Math.abs(p.DiasRestantes)} d)` : (p.DiasRestantes === 0 ? 'Vence hoy' : `En ${p.DiasRestantes} d`),
                    formatearBs(p.SaldoPendiente)
                ])
                : [['--', 'Sin préstamos pendientes de cobro.', '--', '--', '--', '0.00']],
            headStyles: { fillColor: [185, 28, 28], textColor: 255, fontSize: 7.8 },
            styles: { fontSize: 7.8, cellPadding: 2, textColor: [30, 41, 59] },
            columnStyles: { 5: { halign: 'right', fontStyle: 'bold' } },
            margin: { left: margen, right: margen, bottom: 18 }
        });

        y = doc.lastAutoTable.finalY + 7;
        if (y > pageHeight - 45) {
            doc.addPage();
            y = 18;
        }

        const ventasPend = datosDashboard.VentasPendientes || [];
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text('4. VENTAS A EMPRESAS PENDIENTES DE COBRO (TOP 6)', margen, y);

        doc.autoTable({
            startY: y + 2.5,
            theme: 'striped',
            head: [['Código', 'Empresa', 'Fecha', 'Peso (g)', 'Estado', `Saldo (${moneda})`]],
            body: ventasPend.length
                ? ventasPend.map(v => [
                    v.CodigoVenta,
                    v.EmpresaNombre,
                    v.FechaVentaStr,
                    `${formatearGramos(v.CantidadGramos)} g`,
                    v.EstadoPago,
                    formatearBs(v.SaldoPendiente)
                ])
                : [['--', 'Sin ventas pendientes de cobro.', '--', '--', '--', '0.00']],
            headStyles: { fillColor: [22, 101, 52], textColor: 255, fontSize: 7.8 },
            styles: { fontSize: 7.8, cellPadding: 2, textColor: [30, 41, 59] },
            columnStyles: {
                3: { halign: 'right' },
                5: { halign: 'right', fontStyle: 'bold' }
            },
            margin: { left: margen, right: margen, bottom: 18 }
        });

        // --- 5. PIE DE PÁGINA EN TODAS LAS HOJAS ---
        const totalPaginas = doc.internal.getNumberOfPages();
        for (let i = 1; i <= totalPaginas; i++) {
            doc.setPage(i);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(100, 116, 139);
            doc.text('Reporte Ejecutivo - Sistema Comercializadora de Oro', margen, pageHeight - 10);
            doc.text(`Página ${i} de ${totalPaginas}`, pageWidth - margen, pageHeight - 10, { align: 'right' });
        }

        const pdfUrl = doc.output('bloburl');
        const ventana = window.open(pdfUrl, '_blank');
        if (!ventana) {
            Swal.fire({
                title: 'Reporte Ejecutivo listo',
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
        console.error('Error al exportar PDF del Dashboard:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error al generar el reporte PDF del Dashboard.' });
    } finally {
        $btn.prop('disabled', !datosDashboard);
    }
}