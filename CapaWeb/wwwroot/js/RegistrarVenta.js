

let empresaSeleccionada = null;
let precioOficialVigente = 0;
let esPrecioEspecial = false;

$(function () {
    inicializarSelect2Empresa();
    cargarPrecioVigente();

    // Seleccionar empresa en Select2
    $('#cboBuscarEmpresa').on('select2:select', function (e) {
        const data = e.params.data.dataCompleta;
        if (data) {
            mostrarEmpresaSeleccionada(data);
            $('#txtCantidadGramos').trigger('focus');
        }
    });

    $('#cboBuscarEmpresa').on('select2:clear', function () {
        limpiarEmpresaSeleccionada();
    });

    $('#btnQuitarEmpresa').on('click', function () {
        limpiarEmpresaSeleccionada();
    });

    // Toggle Precio Especial / Precio Oficial
    $('#btnTogglePrecioEspecial').on('click', function () {
        alternarPrecioEspecial(!esPrecioEspecial);
    });

    // Filtro numérico y cálculo en vivo
    $('#txtCantidadGramos, #txtPagoInicial').on('input', function () {
        const filtrado = $(this).val().replace(/[^0-9.,]/g, '');
        if ($(this).val() !== filtrado) {
            $(this).val(filtrado);
        }
        recalcularVenta();
    });

    $('#txtPrecioGramo').on('input', function () {
        if (!esPrecioEspecial) return;
        const filtrado = $(this).val().replace(/[^0-9.,]/g, '');
        if ($(this).val() !== filtrado) {
            $(this).val(filtrado);
        }
        recalcularVenta();
    });

    // Cambio de modalidad de pago (contado / parcial / credito)
    $('input[name="rbModalidadPago"]').on('change', function () {
        aplicarModalidadPago();
    });

    $('#btnLimpiarVenta').on('click', function () {
        reiniciarFormularioVenta();
    });

    $('#frmVenta').on('submit', function (e) {
        e.preventDefault();
        registrarVenta();
    });
});

function obtenerInicialesEmpresa(nombre) {
    const partes = (nombre || '').trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'EM';
    if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
    return (partes[0].charAt(0) + partes[1].charAt(0)).toUpperCase();
}

function inicializarSelect2Empresa() {
    $('#cboBuscarEmpresa').empty().select2({
        placeholder: 'Buscar empresa por razón social o NIT...',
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
                            text: `${emp.RazonSocial}${nitTxt}`,
                            dataCompleta: emp
                        };
                    })
                };
            },
            error: function (xhr) {
                if (xhr.status === 401) {
                    manejarSesionExpirada();
                }
            }
        }
    });
}

async function cargarPrecioVigente() {
    const $card = $('#cardPrecioVigente');
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Configuracion/ObtenerPrecioVigente', {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const res = await response.json();

        if (!res || !res.Estado || !res.Data) {
            precioOficialVigente = 0;
            $('#lblPrecioVigente').text('Sin definir');
            $('#lblPrecioBolsa').text('--');
            $('#lblFechaPrecio').text('--');
            $('#badgeEstadoPrecio')
                .removeClass('text-bg-warning')
                .addClass('text-bg-danger')
                .html('<i class="fas fa-exclamation-triangle me-1"></i>Sin definir');
            alternarPrecioEspecial(false);
            return;
        }

        const p = res.Data;
        precioOficialVigente = Number(p.PrecioCompraGramo) || 0;

        $('#lblPrecioVigente').text(`Bs ${formatearBs(precioOficialVigente)}`);
        $('#lblPrecioBolsa').text(
            p.PrecioReferenciaBolsa != null ? `Bs ${formatearBs(p.PrecioReferenciaBolsa)}` : 'No registrada'
        );
        $('#lblFechaPrecio').text(p.FechaRegistroLocal || '--');
        $('#badgeEstadoPrecio')
            .removeClass('text-bg-danger')
            .addClass('text-bg-warning')
            .html('<i class="fas fa-star me-1"></i>Vigente');

        alternarPrecioEspecial(false);
    } catch (err) {
        console.error('Error al cargar precio vigente:', err);
        Toast.fire({ icon: 'error', title: 'Error al consultar el precio vigente del oro.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
}

function mostrarEmpresaSeleccionada(data) {
    empresaSeleccionada = data;

    const razon = (data.RazonSocial || '').trim();
    const nit = (data.Nit || '').trim();
    const contacto = (data.ContactoNombre || '').trim();
    const telefono = (data.Telefono || '').trim();

    $('#lblEmpresaIniciales').text(obtenerInicialesEmpresa(razon));
    $('#lblEmpresaNombre').text(razon || '--').attr('title', razon);
    $('#lblEmpresaNit').text(nit || 'S/N');
    $('#lblEmpresaContacto').text(contacto || 'No registrado').attr('title', contacto);
    $('#lblEmpresaTelefono').text(telefono || 'No registrado');

    $('#divSinEmpresa').addClass('d-none');
    $('#divDatosEmpresa').removeClass('d-none');
    $('#btnQuitarEmpresa').removeClass('d-none');
}

function limpiarEmpresaSeleccionada() {
    empresaSeleccionada = null;
    $('#cboBuscarEmpresa').val(null).trigger('change');
    $('#divDatosEmpresa').addClass('d-none');
    $('#divSinEmpresa').removeClass('d-none');
    $('#btnQuitarEmpresa').addClass('d-none');
}

function alternarPrecioEspecial(activar) {
    esPrecioEspecial = !!activar;

    const $btn = $('#btnTogglePrecioEspecial');
    const $txtPrecio = $('#txtPrecioGramo');
    const $badge = $('#badgeModoEspecial');
    const $previewPrecio = $('#previewPrecioGramo');

    if (esPrecioEspecial) {
        $txtPrecio.prop('readonly', false).addClass('border-warning');
        $btn
            .removeClass('btn-outline-warning')
            .addClass('btn-warning text-dark')
            .attr('title', 'Volver al precio oficial vigente')
            .html('<i class="fas fa-unlock me-1"></i>Precio Oficial');
        $badge.removeClass('d-none');
        $previewPrecio
            .removeClass('text-danger text-success')
            .addClass('text-warning fw-semibold')
            .text('Ingrese el precio por gramo acordado con la empresa.');

        $txtPrecio.trigger('focus').trigger('select');
    } else {
        $txtPrecio
            .prop('readonly', true)
            .removeClass('border-warning')
            .val(precioOficialVigente > 0 ? precioOficialVigente.toFixed(2) : '');
        $btn
            .removeClass('btn-warning text-dark')
            .addClass('btn-outline-warning')
            .attr('title', 'Desbloquear precio por gramo para esta venta')
            .html('<i class="fas fa-lock me-1"></i>Precio Especial');
        $badge.addClass('d-none');
        $previewPrecio
            .removeClass('text-danger text-success text-warning fw-semibold')
            .text('Precio oficial vigente. Use "Precio Especial" para negociar otro precio.');
    }

    recalcularVenta();
}

function aplicarModalidadPago() {
    const modalidad = $('input[name="rbModalidadPago"]:checked').val() || 'contado';
    const $txtPago = $('#txtPagoInicial');
    const $grupoMedio = $('#grupoMedioPago');

    if (modalidad === 'contado') {
        $txtPago.prop('readonly', true).removeClass('border-info');
        $grupoMedio.removeClass('opacity-50');
        $('input[name="rbTipoPagoInicial"]').prop('disabled', false);
    } else if (modalidad === 'parcial') {
        $txtPago.prop('readonly', false).addClass('border-info').val('');
        $grupoMedio.removeClass('opacity-50');
        $('input[name="rbTipoPagoInicial"]').prop('disabled', false);
        setTimeout(() => $txtPago.trigger('focus'), 50);
    } else {
        // A crédito (sin pago inicial)
        $txtPago.prop('readonly', true).removeClass('border-info').val('0.00');
        $grupoMedio.addClass('opacity-50');
        $('input[name="rbTipoPagoInicial"]').prop('disabled', true);
    }

    recalcularVenta();
}

function recalcularVenta() {
    const gramosRaw = $('#txtCantidadGramos').val().trim();
    const precioRaw = $('#txtPrecioGramo').val().trim();
    const modalidad = $('input[name="rbModalidadPago"]:checked').val() || 'contado';

    const $previewGramos = $('#previewGramos');
    const $previewPrecio = $('#previewPrecioGramo');
    const $previewPago = $('#previewPagoInicial');
    const $txtPago = $('#txtPagoInicial');
    const $txtSaldo = $('#txtSaldoPendiente');

    let gramos = 0;
    let precio = 0;
    let gramosValido = false;
    let precioValido = false;

    // 1. Validar gramos (hasta 3 decimales)
    if (gramosRaw !== '') {
        const vG = parsearMontoDecimal(gramosRaw, 3);
        if (!vG.valido || vG.valor <= 0) {
            $previewGramos
                .removeClass('text-success')
                .addClass('text-danger fw-semibold')
                .html(`<i class="fas fa-exclamation-triangle me-1"></i>${escaparHtml(vG.mensaje || 'Debe ser mayor a 0.')}`);
        } else {
            gramos = Math.round(vG.valor * 1000) / 1000;
            gramosValido = true;
            $previewGramos
                .removeClass('text-danger')
                .addClass('text-success fw-semibold')
                .html(`<i class="fas fa-check-circle me-1"></i>Peso: ${formatearGramos(gramos)} g`);
        }
    } else {
        $previewGramos
            .removeClass('text-danger text-success fw-semibold')
            .text('Permite hasta 3 decimales.');
    }

    // 2. Validar precio por gramo (hasta 2 decimales)
    if (esPrecioEspecial) {
        if (!precioRaw) {
            $previewPrecio
                .removeClass('text-danger text-success')
                .addClass('text-warning fw-semibold')
                .text('Ingrese el precio por gramo acordado con la empresa.');
        } else {
            const vP = parsearMontoDecimal(precioRaw, 2);
            if (!vP.valido || vP.valor <= 0) {
                $previewPrecio
                    .removeClass('text-success text-warning')
                    .addClass('text-danger fw-semibold')
                    .html(`<i class="fas fa-exclamation-triangle me-1"></i>${escaparHtml(vP.mensaje || 'El precio debe ser mayor a 0.')}`);
            } else {
                precio = Math.round(vP.valor * 100) / 100;
                precioValido = true;
                $previewPrecio
                    .removeClass('text-danger text-warning')
                    .addClass('text-success fw-semibold')
                    .html(`<i class="fas fa-check-circle me-1"></i>Precio acordado: Bs ${formatearBs(precio)} / g`);
            }
        }
    } else if (precioOficialVigente > 0) {
        precio = precioOficialVigente;
        precioValido = true;
    }

    // 3. Calcular Total de Venta
    const total = (gramosValido && precioValido)
        ? Math.round((gramos * precio) * 100) / 100
        : 0;

    $('#lblTotalVenta').text(`Bs ${formatearBs(total)}`);
    $('#lblFormulaVenta').text(`${formatearGramos(gramos)} g × Bs ${formatearBs(precio)}`);

    // 4. Calcular Pago Inicial y Saldo Pendiente según modalidad
    let pagoInicial = 0;
    let pagoValido = true;

    if (modalidad === 'contado') {
        pagoInicial = total;
        $txtPago.val(total > 0 ? total.toFixed(2) : '0.00');
        $txtSaldo.val('0.00').removeClass('text-danger').addClass('text-success');
        $previewPago
            .removeClass('text-danger text-warning')
            .addClass('text-success fw-semibold')
            .html('<i class="fas fa-check-double me-1"></i>Pago total al contado: la venta quedará en estado <strong>Pagado</strong> (Saldo Bs 0.00).');
    } else if (modalidad === 'credito') {
        pagoInicial = 0;
        $txtPago.val('0.00');
        $txtSaldo.val(formatearBs(total)).removeClass('text-success').addClass(total > 0 ? 'text-danger' : '');
        $previewPago
            .removeClass('text-danger text-success')
            .addClass('text-warning fw-semibold')
            .html(`<i class="fas fa-clock me-1"></i>Venta a crédito: quedará en estado <strong>Pendiente</strong> por <strong>Bs ${formatearBs(total)}</strong>.`);
    } else {
        const pagoRaw = $txtPago.val().trim();
        if (pagoRaw === '') {
            pagoValido = false;
            $txtSaldo.val(formatearBs(total)).removeClass('text-success').addClass(total > 0 ? 'text-danger' : '');
            $previewPago
                .removeClass('text-danger text-success text-warning fw-semibold')
                .addClass('text-body-secondary')
                .html('<i class="fas fa-info-circle me-1"></i>Ingrese el adelanto recibido (debe ser mayor a 0 y menor al total).');
        } else {
            const vPago = parsearMontoDecimal(pagoRaw, 2);
            if (!vPago.valido || vPago.valor <= 0) {
                pagoValido = false;
                $txtSaldo.val(formatearBs(total)).removeClass('text-success').addClass('text-danger');
                $previewPago
                    .removeClass('text-body-secondary text-success text-warning')
                    .addClass('text-danger fw-semibold')
                    .html(`<i class="fas fa-exclamation-triangle me-1"></i>${escaparHtml(vPago.mensaje || 'El pago inicial debe ser mayor a 0.')}`);
            } else {
                pagoInicial = Math.round(vPago.valor * 100) / 100;
                if (total > 0 && pagoInicial >= total) {
                    pagoValido = false;
                    $txtSaldo.val('Excede / Total').removeClass('text-success').addClass('text-danger');
                    $previewPago
                        .removeClass('text-body-secondary text-success text-warning')
                        .addClass('text-danger fw-semibold')
                        .html('<i class="fas fa-exclamation-triangle me-1"></i>Para pagar el monto completo use la opción <strong>Pago Total</strong>.');
                } else {
                    const saldo = Math.max(0, Math.round((total - pagoInicial) * 100) / 100);
                    $txtSaldo.val(formatearBs(saldo)).removeClass('text-success').addClass('text-danger');
                    $previewPago
                        .removeClass('text-danger text-body-secondary text-warning')
                        .addClass('text-success fw-semibold')
                        .html(`<i class="fas fa-adjust me-1"></i>Pago parcial: quedará un saldo pendiente de <strong>Bs ${formatearBs(saldo)}</strong>.`);
                }
            }
        }
    }

    const saldoFinal = Math.max(0, Math.round((total - pagoInicial) * 100) / 100);
    return {
        valido: gramosValido && precioValido && total > 0 && pagoValido,
        gramos,
        precio,
        total,
        pagoInicial,
        saldo: saldoFinal,
        modalidad
    };
}

function reiniciarFormularioVenta() {
    limpiarEmpresaSeleccionada();
    $('#txtCantidadGramos').val('');
    $('#txtObservacion').val('');
    $('#rbModContado').prop('checked', true);
    $('#rbPagoEfectivo').prop('checked', true);
    alternarPrecioEspecial(false);
    aplicarModalidadPago();
}

async function registrarVenta() {
    if (!empresaSeleccionada || !empresaSeleccionada.IdEmpresa) {
        Toast.fire({ icon: 'warning', title: 'Debe seleccionar una empresa compradora.' });
        $('#cboBuscarEmpresa').select2('open');
        return;
    }

    const calc = recalcularVenta();
    if (!calc.valido) {
        Toast.fire({ icon: 'warning', title: 'Verifique el peso en gramos, el precio por gramo y el pago recibido.' });
        return;
    }

    const tipoPagoInicial = calc.pagoInicial > 0
        ? ($('input[name="rbTipoPagoInicial"]:checked').val() || 'Efectivo')
        : 'Efectivo';

    const observacion = $('#txtObservacion').val().trim();
    const estadoResultante = calc.saldo === 0 ? 'Pagado' : (calc.pagoInicial > 0 ? 'Parcial' : 'Pendiente');

    const confirmacion = await Swal.fire({
        title: '¿Confirmar registro de venta?',
        html: `
            <div class="text-start small border rounded-3 p-3">
                <div><strong>Empresa:</strong> ${escaparHtml(empresaSeleccionada.RazonSocial)}</div>
                <div><strong>Peso:</strong> ${formatearGramos(calc.gramos)} g &nbsp;|&nbsp; <strong>Precio/g:</strong> Bs ${formatearBs(calc.precio)}</div>
                <hr class="my-2" />
                <div class="fs-6 text-success"><strong>Total Venta: Bs ${formatearBs(calc.total)}</strong></div>
                <div><strong>Pago recibido:</strong> Bs ${formatearBs(calc.pagoInicial)} ${calc.pagoInicial > 0 ? `(${escaparHtml(tipoPagoInicial)})` : '(A crédito)'}</div>
                <div><strong>Saldo pendiente:</strong> <span class="${calc.saldo > 0 ? 'text-danger fw-bold' : 'text-success fw-bold'}">Bs ${formatearBs(calc.saldo)}</span> (${estadoResultante})</div>
            </div>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#198754',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, registrar venta',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const $btn = $('#btnRegistrarVenta');
    const $card = $('#cardFormVenta');

    $btn.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Ventas/RegistrarVenta', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                IdEmpresa: empresaSeleccionada.IdEmpresa,
                CantidadGramos: calc.gramos,
                PrecioGramo: calc.precio,
                TotalBs: calc.total,
                PagoInicial: calc.pagoInicial,
                TipoPagoInicial: tipoPagoInicial,
                Observacion: observacion || null
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (response.status === 403) {
            Toast.fire({ icon: 'warning', title: 'Solo un Administrador puede registrar ventas de oro.' });
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();
        if (!resp || !resp.Estado) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No fue posible registrar la venta.'
            });
            return;
        }

        Toast.fire({
            icon: 'success',
            title: resp.Mensaje || 'Venta registrada correctamente.'
        });

        if (resp.Data && resp.Data.IdVenta > 0) {
            await imprimirDocumentoVenta(resp.Data.IdVenta);
        }

        reiniciarFormularioVenta();
    } catch (err) {
        console.error('Error al registrar venta:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error de comunicación con el servidor.' });
    } finally {
        $card.LoadingOverlay('hide');
        $btn.prop('disabled', false);
    }
}