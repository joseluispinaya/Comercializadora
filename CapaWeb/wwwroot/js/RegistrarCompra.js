
let clienteSeleccionado = null;
let precioOficialVigente = 0;
let esPrecioEspecial = false;

$(function () {
    inicializarSelect2Cliente();
    cargarPrecioVigente();

    // Evento SELECCIONAR de Select2
    $('#cboBuscarCliente').on('select2:select', function (e) {
        const data = e.params.data.dataCompleta;
        if (data) {
            mostrarClienteSeleccionado(data);
            $('#txtCantidadGramos').trigger('focus');
        }
    });

    // Evento al limpiar Select2 desde la "x"
    $('#cboBuscarCliente').on('select2:clear', function () {
        limpiarClienteSeleccionado();
    });

    $('#btnQuitarCliente').on('click', function () {
        limpiarClienteSeleccionado();
    });

    // Botón para desbloquear / restaurar el precio por gramo
    $('#btnTogglePrecioEspecial').on('click', function () {
        alternarPrecioEspecial(!esPrecioEspecial);
    });

    // Filtro de entrada numérica y cálculo automático en vivo
    $('#txtCantidadGramos').on('input', function () {
        const filtrado = $(this).val().replace(/[^0-9.,]/g, '');
        if ($(this).val() !== filtrado) {
            $(this).val(filtrado);
        }
        recalcularTotal();
    });

    $('#txtPrecioGramo').on('input', function () {
        if (!esPrecioEspecial) return;
        const filtrado = $(this).val().replace(/[^0-9.,]/g, '');
        if ($(this).val() !== filtrado) {
            $(this).val(filtrado);
        }
        recalcularTotal();
    });

    $('#btnLimpiarCompra').on('click', function () {
        reiniciarFormularioCompra();
    });

    $('#frmCompraOro').on('submit', function (e) {
        e.preventDefault();
        registrarCompra();
    });

    // $('#btnImprimir').on('click', async function () {
    //     await imprimirTicket(1);
    // });
});

// function formatearGramos(valor) {
//     const num = Number(valor);
//     if (isNaN(num)) return '0.000';
//     return num.toLocaleString('en-US', {
//         minimumFractionDigits: 3,
//         maximumFractionDigits: 3
//     });
// }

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
        minimumInputLength: 2, // Puedes subirlo a 2 si prefieres menos peticiones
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
    $('#lblClienteDireccion').text(direccion || 'No registrada');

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
            $('#lblRefBolsaVigente').text('--');
            $('#lblFechaVigente').text('--');
            $('#alertaSinPrecioVigente').removeClass('d-none').addClass('d-flex');
            alternarPrecioEspecial(false);
            return;
        }

        const p = res.Data;
        precioOficialVigente = Number(p.PrecioCompraGramo) || 0;

        $('#lblPrecioVigente').text(`Bs ${formatearBs(precioOficialVigente)}`);
        $('#lblRefBolsaVigente').text(
            p.PrecioReferenciaBolsa != null ? formatearBs(p.PrecioReferenciaBolsa) : 'No registrada'
        );
        $('#lblFechaVigente').text(p.FechaRegistroLocal || '--');
        $('#alertaSinPrecioVigente').addClass('d-none').removeClass('d-flex');

        // Aplicar el precio oficial bloqueado al iniciar
        alternarPrecioEspecial(false);
    } catch (err) {
        console.error('Error al cargar precio vigente:', err);
        Toast.fire({ icon: 'error', title: 'Error al consultar el precio vigente del oro.' });
    } finally {
        $card.LoadingOverlay('hide');
    }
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
            .text('Ingrese el precio especial acordado por gramo (sin separador de miles).');

        $txtPrecio.trigger('focus').trigger('select');
    } else {
        $txtPrecio
            .prop('readonly', true)
            .removeClass('border-warning')
            .val(precioOficialVigente > 0 ? precioOficialVigente.toFixed(2) : '');
        $btn
            .removeClass('btn-warning text-dark')
            .addClass('btn-outline-warning')
            .attr('title', 'Desbloquear precio por gramo para esta compra')
            .html('<i class="fas fa-lock me-1"></i>Precio Especial');
        $badge.addClass('d-none');
        $previewPrecio
            .removeClass('text-danger text-success text-warning fw-semibold')
            .text('Precio oficial vigente. Use "Precio Especial" si requiere modificarlo.');
    }

    recalcularTotal();
}

function recalcularTotal() {
    const gramosRaw = $('#txtCantidadGramos').val().trim();
    const precioRaw = $('#txtPrecioGramo').val().trim();

    const $previewGramos = $('#previewGramos');
    const $previewPrecio = $('#previewPrecioGramo');

    let gramos = 0;
    let precio = 0;

    // 1. Validar gramos (hasta 3 decimales)
    if (!gramosRaw) {
        $previewGramos
            .removeClass('text-danger text-success fw-semibold')
            .text('Permite hasta 3 decimales (ej: 0.750 o 12.500).');
    } else {
        const validGramos = parsearMontoDecimal(gramosRaw, 3);
        if (!validGramos.valido || validGramos.valor <= 0) {
            $previewGramos
                .removeClass('text-success')
                .addClass('text-danger fw-semibold')
                .html(`<i class="fas fa-exclamation-triangle me-1"></i>${escaparHtml(validGramos.mensaje || 'Ingrese una cantidad mayor a 0.')}`);
        } else {
            gramos = validGramos.valor;
            $previewGramos
                .removeClass('text-danger')
                .addClass('text-success fw-semibold')
                .html(`<i class="fas fa-check-circle me-1"></i>Peso: ${formatearGramos(gramos)} g`);
        }
    }

    // 2. Validar precio por gramo (hasta 2 decimales)
    if (esPrecioEspecial) {
        if (!precioRaw) {
            $previewPrecio
                .removeClass('text-danger text-success')
                .addClass('text-warning fw-semibold')
                .text('Ingrese el precio especial acordado por gramo (sin separador de miles).');
        } else {
            const validPrecio = parsearMontoDecimal(precioRaw, 2);
            if (!validPrecio.valido || validPrecio.valor <= 0) {
                $previewPrecio
                    .removeClass('text-success text-warning')
                    .addClass('text-danger fw-semibold')
                    .html(`<i class="fas fa-exclamation-triangle me-1"></i>${escaparHtml(validPrecio.mensaje || 'El precio debe ser mayor a 0.')}`);
            } else {
                precio = validPrecio.valor;
                $previewPrecio
                    .removeClass('text-danger text-warning')
                    .addClass('text-success fw-semibold')
                    .html(`<i class="fas fa-check-circle me-1"></i>Precio especial: Bs ${formatearBs(precio)} / g`);
            }
        }
    } else {
        precio = precioOficialVigente > 0 ? precioOficialVigente : 0;
    }

    // 3. Calcular TotalBs automáticamente
    const total = (gramos > 0 && precio > 0)
        ? Math.round((gramos * precio) * 100) / 100
        : 0;

    $('#lblTotalBs').text(`Bs ${formatearBs(total)}`);
    $('#lblDetalleCalculo').text(`${formatearGramos(gramos)} g × Bs ${formatearBs(precio)}`);

    return { gramos, precio, total };
}

function reiniciarFormularioCompra() {
    limpiarClienteSeleccionado();
    $('#txtCantidadGramos').val('');
    $('#txtObservacion').val('');
    $('#rbEfectivo').prop('checked', true);

    // Siempre vuelve al precio oficial establecido y bloqueado
    alternarPrecioEspecial(false);
}

async function registrarCompra() {
    if (!clienteSeleccionado || !clienteSeleccionado.IdCliente) {
        Toast.fire({ icon: 'warning', title: 'Debe seleccionar un cliente para registrar la compra.' });
        $('#cboBuscarCliente').select2('open');
        return;
    }

    const gramosRaw = $('#txtCantidadGramos').val().trim();
    const validGramos = parsearMontoDecimal(gramosRaw, 3);
    if (!validGramos.valido || validGramos.valor <= 0) {
        Toast.fire({
            icon: 'warning',
            title: validGramos.valido ? 'La cantidad en gramos debe ser mayor a 0.' : validGramos.mensaje
        });
        $('#txtCantidadGramos').trigger('focus');
        return;
    }

    let precioGramo = precioOficialVigente;
    if (esPrecioEspecial) {
        const precioRaw = $('#txtPrecioGramo').val().trim();
        const validPrecio = parsearMontoDecimal(precioRaw, 2);
        if (!validPrecio.valido || validPrecio.valor <= 0) {
            Toast.fire({
                icon: 'warning',
                title: validPrecio.valido ? 'El precio por gramo debe ser mayor a 0.' : validPrecio.mensaje
            });
            $('#txtPrecioGramo').trigger('focus');
            return;
        }
        precioGramo = validPrecio.valor;
    } else if (precioGramo <= 0) {
        Toast.fire({
            icon: 'warning',
            title: 'No hay un precio vigente configurado. Registre un precio oficial o active Precio Especial.'
        });
        return;
    }

    const cantidadGramos = Math.round(validGramos.valor * 1000) / 1000;
    const precioFinal = Math.round(precioGramo * 100) / 100;
    const totalBs = Math.round((cantidadGramos * precioFinal) * 100) / 100;
    const tipoPago = $('input[name="rbTipoPago"]:checked').val() || 'Efectivo';
    const observacion = $('#txtObservacion').val().trim();
    const nombreCliente = clienteSeleccionado.NombreCompleto ||
        `${clienteSeleccionado.Nombres || ''} ${clienteSeleccionado.Apellidos || ''}`.trim();

    const avisoEspecial = esPrecioEspecial && precioFinal !== precioOficialVigente
        ? '<div class="text-warning small fw-semibold mt-1"><i class="fas fa-unlock-alt me-1"></i>Se aplicará precio especial</div>'
        : '';

    const confirmacion = await Swal.fire({
        title: '¿Confirmar compra de oro?',
        html: `
            <div class="text-start small border rounded-3 p-3">
                <div><strong>Cliente:</strong> ${escaparHtml(nombreCliente)} (CI: ${escaparHtml(clienteSeleccionado.NroCi)})</div>
                <div><strong>Peso:</strong> ${formatearGramos(cantidadGramos)} g</div>
                <div><strong>Precio/g:</strong> Bs ${formatearBs(precioFinal)}</div>
                <div><strong>Pago:</strong> ${escaparHtml(tipoPago)}</div>
                <hr class="my-2" />
                <div class="fs-6 text-success"><strong>Total a Pagar: Bs ${formatearBs(totalBs)}</strong></div>
                ${avisoEspecial}
            </div>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#198754',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, registrar compra',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const $btn = $('#btnRegistrarCompra');
    const $card = $('#cardFormCompra');

    $btn.prop('disabled', true);
    $card.LoadingOverlay('show');

    try {
        const response = await fetch('/Compras/RegistrarCompra', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                IdCliente: clienteSeleccionado.IdCliente,
                CantidadGramos: cantidadGramos,
                PrecioGramo: precioFinal,
                TotalBs: totalBs,
                TipoPago: tipoPago,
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
                title: resp?.Mensaje || 'No fue posible registrar la compra de oro.'
            });
            return;
        }

        // Mostrar IdCompraGenerada y Código en consola por ahora
        // console.log('IdCompraGenerada:', resp.Data?.IdCompra, '| CodigoCompra:', resp.Data?.CodigoCompra, resp.Data);

        Toast.fire({
            icon: 'success',
            title: resp.Mensaje || 'Compra registrada correctamente.'
        });

        // Abrir comprobante térmico de 80 mm
        if (resp.Data && resp.Data.IdCompra > 0) {
            await imprimirTicket(resp.Data.IdCompra);
        }

        // Limpiar formulario y restaurar precio vigente oficial bloqueado
        reiniciarFormularioCompra();
    } catch (err) {
        console.error('Error al registrar compra:', err);
        Toast.fire({ icon: 'error', title: 'Ocurrió un error de comunicación con el servidor.' });
    } finally {
        $card.LoadingOverlay('hide');
        $btn.prop('disabled', false);
    }
}

// Inicializar Select2 para búsqueda de clientes y cargar precio vigente al iniciar la página