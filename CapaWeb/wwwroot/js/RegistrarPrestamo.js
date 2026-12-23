
let clienteSeleccionado = null;
let pickerCancelacion = null;
let modoCalculoInteres = 'porcentaje'; // 'porcentaje' | 'monto'

$(function () {
    pickerCancelacion = flatpickr('#txtFechaCancelacion', {
        dateFormat: 'd/m/Y',
        minDate: 'today',
        allowInput: false,
        locale: 'es'
    });

    inicializarSelect2Cliente();

    // Seleccionar cliente en Select2
    $('#cboBuscarCliente').on('select2:select', function (e) {
        const data = e.params.data.dataCompleta;
        if (data) {
            mostrarClienteSeleccionado(data);
            consultarEstadoCrediticio(data.IdCliente);
            $('#txtMontoCapital').trigger('focus');
        }
    });

    $('#cboBuscarCliente').on('select2:clear', function () {
        limpiarClienteSeleccionado();
    });

    $('#btnQuitarCliente').on('click', function () {
        limpiarClienteSeleccionado();
    });

    // Filtro numérico y recálculo en vivo
    $('#txtMontoCapital').on('input', function () {
        filtrarEntradaDecimal(this);
        recalcularPrestamo('capital');
    });

    $('#txtPorcentajeInteres').on('input', function () {
        filtrarEntradaDecimal(this);
        modoCalculoInteres = 'porcentaje';
        recalcularPrestamo('porcentaje');
    });

    $('#txtMontoInteres').on('input', function () {
        filtrarEntradaDecimal(this);
        modoCalculoInteres = 'monto';
        recalcularPrestamo('monto');
    });

    $('#btnLimpiarPrestamo').on('click', function () {
        reiniciarFormularioPrestamo();
    });

    $('#frmPrestamo').on('submit', function (e) {
        e.preventDefault();
        registrarPrestamo();
    });
});

function filtrarEntradaDecimal(elemento) {
    const filtrado = $(elemento).val().replace(/[^0-9.,]/g, '');
    if ($(elemento).val() !== filtrado) {
        $(elemento).val(filtrado);
    }
}

function obtenerInicialesCliente(nombreCompleto) {
    const partes = (nombreCompleto || '').trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'CL';
    if (partes.length === 1) return partes[0].charAt(0).toUpperCase();
    return (partes[0].charAt(0) + partes[partes.length - 1].charAt(0)).toUpperCase();
}

function inicializarSelect2Cliente() {
    $('#cboBuscarCliente').empty().select2({
        placeholder: 'Buscar cliente por CI, nombre o apellido...',
        allowClear: true,
        width: '100%',
        language: 'es',
        minimumInputLength: 1,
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
                        text: `${c.Apellidos} ${c.Nombres} (CI: ${c.NroCi})`,
                        dataCompleta: c
                    }))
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

function mostrarClienteSeleccionado(data) {
    clienteSeleccionado = data;

    const nombre = data.NombreCompleto || `${data.Nombres || ''} ${data.Apellidos || ''}`.trim();
    const ci = (data.NroCi || '').trim();
    const celular = (data.Celular || '').trim();
    const direccion = (data.Direccion || '').trim();

    $('#lblClienteIniciales').text(obtenerInicialesCliente(nombre));
    $('#lblClienteNombre').text(nombre || '--');
    $('#lblClienteCi').text(ci || '--');
    $('#lblClienteCelular').text(celular || 'No registrado');
    $('#lblClienteDireccion').text(direccion || 'No registrada').attr('title', direccion || '');

    $('#divSinCliente').addClass('d-none');
    $('#divDatosCliente').removeClass('d-none');
    $('#btnQuitarCliente').removeClass('d-none');
}

function limpiarClienteSeleccionado() {
    clienteSeleccionado = null;
    $('#cboBuscarCliente').val(null).trigger('change');
    $('#divDatosCliente').addClass('d-none');
    $('#divSinCliente').removeClass('d-none');
    $('#btnQuitarCliente').addClass('d-none');
    $('#lblPrestamosActivos').text('0');
    $('#lblSaldoDeudaCliente').text('Bs 0.00');
}

async function consultarEstadoCrediticio(idCliente) {
    const $badge = $('#badgeEstadoCredito');
    $badge.removeClass('text-bg-success text-bg-warning text-bg-danger').addClass('text-bg-secondary').text('Consultando...');
    $('#lblPrestamosActivos').text('--');
    $('#lblSaldoDeudaCliente').text('--');

    try {
        const response = await fetch(`/Prestamos/HistorialPorCliente?idCliente=${encodeURIComponent(idCliente)}`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (!response.ok) return;

        const resp = await response.json();
        if (!resp || !resp.Estado || !resp.Data || !resp.Data.Resumen) {
            $badge.text('Sin datos');
            return;
        }

        const r = resp.Data.Resumen;
        const activos = Number(r.PrestamosActivos) || 0;
        const saldo = Number(r.SaldoPendienteTotal) || 0;

        $('#lblPrestamosActivos').text(activos);
        $('#lblSaldoDeudaCliente').text(`Bs ${formatearBs(saldo)}`);

        if (saldo > 0) {
            $badge
                .removeClass('text-bg-secondary text-bg-success')
                .addClass('text-bg-warning')
                .html('<i class="fas fa-exclamation-circle me-1"></i>Con deuda');
        } else {
            $badge
                .removeClass('text-bg-secondary text-bg-warning')
                .addClass('text-bg-success')
                .html('<i class="fas fa-check-circle me-1"></i>Al día');
        }
    } catch (err) {
        console.warn('No se pudo consultar el historial crediticio:', err);
        $badge.text('Sin verificar');
    }
}

function recalcularPrestamo(origen) {
    const capitalRaw = $('#txtMontoCapital').val().trim();
    const pctRaw = $('#txtPorcentajeInteres').val().trim();
    const interesRaw = $('#txtMontoInteres').val().trim();
    const $resumen = $('#lblResumenCalculo');

    let capital = 0;
    let porcentaje = 0;
    let interes = 0;

    // 1. Validar Capital
    if (capitalRaw !== '') {
        const validCap = parsearMontoDecimal(capitalRaw, 2);
        if (!validCap.valido || validCap.valor <= 0) {
            $('#txtMontoTotal').val('0.00');
            $resumen
                .removeClass('text-body-secondary text-success')
                .addClass('text-danger fw-semibold')
                .html(`<i class="fas fa-exclamation-triangle me-1"></i>Capital: ${escaparHtml(validCap.mensaje || 'Debe ser mayor a 0.')}`);
            return { valido: false, capital: 0, interes: 0, total: 0 };
        }
        capital = Math.round(validCap.valor * 100) / 100;
    }

    // 2. Calcular Interés según el campo que se está editando
    if (origen === 'porcentaje' || (origen === 'capital' && modoCalculoInteres === 'porcentaje')) {
        if (pctRaw !== '') {
            const validPct = parsearMontoDecimal(pctRaw, 2);
            if (!validPct.valido || validPct.valor < 0) {
                $('#txtMontoTotal').val(formatearBs(capital));
                $resumen
                    .removeClass('text-body-secondary text-success')
                    .addClass('text-danger fw-semibold')
                    .html(`<i class="fas fa-exclamation-triangle me-1"></i>Porcentaje: ${escaparHtml(validPct.mensaje || 'Valor no válido.')}`);
                return { valido: false, capital, interes: 0, total: capital };
            }
            porcentaje = validPct.valor;
            interes = capital > 0 ? Math.round((capital * (porcentaje / 100)) * 100) / 100 : 0;
            $('#txtMontoInteres').val(capital > 0 ? interes.toFixed(2) : '');
        } else {
            interes = 0;
            if (origen === 'porcentaje') {
                $('#txtMontoInteres').val('');
            }
        }
    } else {
        // Edición directa de Interés en Bs (o cambio de capital manteniendo monto fijo)
        if (interesRaw !== '') {
            const validInt = parsearMontoDecimal(interesRaw, 2);
            if (!validInt.valido || validInt.valor < 0) {
                $('#txtMontoTotal').val(formatearBs(capital));
                $resumen
                    .removeClass('text-body-secondary text-success')
                    .addClass('text-danger fw-semibold')
                    .html(`<i class="fas fa-exclamation-triangle me-1"></i>Interés (Bs): ${escaparHtml(validInt.mensaje || 'Valor no válido.')}`);
                return { valido: false, capital, interes: 0, total: capital };
            }
            interes = Math.round(validInt.valor * 100) / 100;
            porcentaje = capital > 0 ? Math.round(((interes / capital) * 100) * 100) / 100 : 0;
            $('#txtPorcentajeInteres').val(capital > 0 ? porcentaje.toFixed(2) : '');
        } else {
            interes = 0;
            if (origen === 'monto') {
                $('#txtPorcentajeInteres').val('');
            }
        }
    }

    const total = Math.round((capital + interes) * 100) / 100;
    $('#txtMontoTotal').val(formatearBs(total));

    if (capital > 0) {
        $resumen
            .removeClass('text-danger text-body-secondary')
            .addClass('text-success fw-semibold')
            .html(`<i class="fas fa-check-circle me-1"></i>Capital: Bs ${formatearBs(capital)} + Interés: Bs ${formatearBs(interes)} (${porcentaje.toFixed(2)}%) = <strong>Total: Bs ${formatearBs(total)}</strong>`);
    } else {
        $resumen
            .removeClass('text-danger text-success fw-semibold')
            .addClass('text-body-secondary')
            .html('<i class="fas fa-info-circle me-1"></i>El porcentaje es solo referencial; se guardará el capital e interés fijo en Bs.');
    }

    return { valido: capital > 0, capital, interes, total, porcentaje };
}

function reiniciarFormularioPrestamo() {
    limpiarClienteSeleccionado();
    $('#txtMontoCapital').val('');
    $('#txtPorcentajeInteres').val('');
    $('#txtMontoInteres').val('');
    $('#txtMontoTotal').val('0.00');
    $('#txtGarantia').val('');
    $('#txtObservacion').val('');
    modoCalculoInteres = 'porcentaje';

    if (pickerCancelacion) {
        pickerCancelacion.clear();
    }

    $('#lblResumenCalculo')
        .removeClass('text-danger text-success fw-semibold')
        .addClass('text-body-secondary')
        .html('<i class="fas fa-info-circle me-1"></i>El porcentaje es solo referencial; se guardará el capital e interés fijo en Bs.');
}

async function registrarPrestamo() {
    if (!clienteSeleccionado || !clienteSeleccionado.IdCliente) {
        Toast.fire({ icon: 'warning', title: 'Debe seleccionar un cliente para registrar el préstamo.' });
        $('#cboBuscarCliente').select2('open');
        return;
    }

    const fechaCancelacionStr = $('#txtFechaCancelacion').val().trim();
    if (!fechaCancelacionStr) {
        Toast.fire({ icon: 'warning', title: 'Debe seleccionar la fecha de cancelación.' });
        $('#txtFechaCancelacion').trigger('focus');
        return;
    }

    const capitalRaw = $('#txtMontoCapital').val().trim();
    const validCap = parsearMontoDecimal(capitalRaw, 2);
    if (!validCap.valido || validCap.valor <= 0) {
        Toast.fire({
            icon: 'warning',
            title: validCap.valido ? 'El monto de capital debe ser mayor a 0.' : validCap.mensaje
        });
        $('#txtMontoCapital').trigger('focus');
        return;
    }

    const interesRaw = $('#txtMontoInteres').val().trim();
    let montoInteres = 0;
    if (interesRaw !== '') {
        const validInt = parsearMontoDecimal(interesRaw, 2);
        if (!validInt.valido || validInt.valor < 0) {
            Toast.fire({
                icon: 'warning',
                title: validInt.valido ? 'El interés no puede ser negativo.' : validInt.mensaje
            });
            $('#txtMontoInteres').trigger('focus');
            return;
        }
        montoInteres = Math.round(validInt.valor * 100) / 100;
    }

    const montoCapital = Math.round(validCap.valor * 100) / 100;
    const montoTotal = Math.round((montoCapital + montoInteres) * 100) / 100;
    const garantia = $('#txtGarantia').val().trim();
    const observacion = $('#txtObservacion').val().trim();
    const nombreCliente = clienteSeleccionado.NombreCompleto ||
        `${clienteSeleccionado.Nombres || ''} ${clienteSeleccionado.Apellidos || ''}`.trim();

    const confirmacion = await Swal.fire({
        title: '¿Confirmar registro de préstamo?',
        html: `
            <div class="text-start small border rounded-3 p-3">
                <div><strong>Cliente:</strong> ${escaparHtml(nombreCliente)} (CI: ${escaparHtml(clienteSeleccionado.NroCi)})</div>
                <div><strong>Fecha límite:</strong> ${escaparHtml(fechaCancelacionStr)}</div>
                <div><strong>Capital:</strong> Bs ${formatearBs(montoCapital)}</div>
                <div><strong>Interés fijo:</strong> Bs ${formatearBs(montoInteres)}</div>
                ${garantia ? `<div><strong>Garantía:</strong> ${escaparHtml(garantia)}</div>` : ''}
                <hr class="my-2" />
                <div class="fs-6 text-success"><strong>Total a Devolver: Bs ${formatearBs(montoTotal)}</strong></div>
            </div>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#198754',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, registrar préstamo',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const $btn = $('#btnRegistrarPrestamo');
    const $card = $('#cardFormPrestamo');

    $btn.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Prestamos/RegistrarPrestamo', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                IdCliente: clienteSeleccionado.IdCliente,
                MontoCapital: montoCapital,
                MontoInteres: montoInteres,
                FechaCancelacionStr: fechaCancelacionStr,
                Garantia: garantia || null,
                Observacion: observacion || null
            })
        });

        if (response.status === 401) {
            manejarSesionExpirada();
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const resp = await response.json();

        if (!resp || !resp.Estado) {
            Toast.fire({
                icon: resp?.Valor || 'warning',
                title: resp?.Mensaje || 'No fue posible registrar el préstamo.'
            });
            return;
        }

        Toast.fire({
            icon: 'success',
            title: resp.Mensaje || 'Préstamo registrado correctamente.'
        });

        if (resp.Data && resp.Data.IdPrestamo > 0) {
            await imprimirDocumentoPrestamo(resp.Data.IdPrestamo);
            // await imprimirDocumentoPrestamo(resp.Data.IdPrestamo);
        }

        reiniciarFormularioPrestamo();
    } catch (err) {
        console.error('Error al registrar préstamo:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error de comunicación con el servidor.' });
    } finally {
        $card.LoadingOverlay('hide');
        $btn.prop('disabled', false);
    }
}

// fin registrar préstamo