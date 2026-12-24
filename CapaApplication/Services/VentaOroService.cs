using CapaApplication.DTOs;
using CapaApplication.Helpers;
using CapaApplication.Interfaces;
using CapaApplication.Responses;

namespace CapaApplication.Services;

public class VentaOroService(IVentaOroRepository ventaOroRepository)
{
    public async Task<Respuesta<DtoVentaRegistrada>> RegistrarVentaAsync(DtoRegistrarVentaOro venta, int idUsuario)
    {
        if (venta is null)
            return Respuesta<DtoVentaRegistrada>.Fail("No se recibieron los datos de la venta.", "warning");

        if (idUsuario <= 0)
            return Respuesta<DtoVentaRegistrada>.Fail("Usuario no válido para registrar la venta.", "warning");

        if (venta.IdEmpresa <= 0)
            return Respuesta<DtoVentaRegistrada>.Fail("Debe seleccionar una empresa compradora válida.", "warning");

        if (venta.CantidadGramos <= 0)
            return Respuesta<DtoVentaRegistrada>.Fail("La cantidad en gramos debe ser mayor a 0.", "warning");

        if (venta.PrecioGramo <= 0)
            return Respuesta<DtoVentaRegistrada>.Fail("El precio por gramo debe ser mayor a 0.", "warning");

        if (venta.PagoInicial < 0)
            return Respuesta<DtoVentaRegistrada>.Fail("El pago inicial no puede ser negativo.", "warning");

        venta.CantidadGramos = ValidacionHelper.RedondearGramos(venta.CantidadGramos);
        venta.PrecioGramo = ValidacionHelper.RedondearBs(venta.PrecioGramo);
        venta.PagoInicial = ValidacionHelper.RedondearBs(venta.PagoInicial);

        venta.TotalBs = venta.TotalBs.HasValue && venta.TotalBs.Value > 0
            ? ValidacionHelper.RedondearBs(venta.TotalBs.Value)
            : ValidacionHelper.RedondearBs(venta.CantidadGramos * venta.PrecioGramo);

        if (venta.TotalBs <= 0)
            return Respuesta<DtoVentaRegistrada>.Fail("El total de la venta debe ser mayor a 0.", "warning");

        if (venta.PagoInicial > venta.TotalBs.Value)
            return Respuesta<DtoVentaRegistrada>.Fail("El pago inicial no puede superar el total de la venta.", "warning");

        if (venta.PagoInicial > 0)
        {
            venta.TipoPagoInicial = ValidacionHelper.NormalizarTipoPago(venta.TipoPagoInicial) ?? string.Empty;
            if (string.IsNullOrEmpty(venta.TipoPagoInicial))
                return Respuesta<DtoVentaRegistrada>.Fail("El medio de pago inicial debe ser Efectivo o QR.", "warning");
        }
        else
        {
            venta.TipoPagoInicial = "Efectivo";
        }

        venta.Observacion = ValidacionHelper.LimpiarOpcional(venta.Observacion);
        if (venta.Observacion is not null && venta.Observacion.Length > 300)
            return Respuesta<DtoVentaRegistrada>.Fail("La observación no puede superar los 300 caracteres.", "warning");

        return await ventaOroRepository.RegistrarVentaAsync(venta, idUsuario);
    }

    public async Task<Respuesta<List<DtoVentaOro>>> ListarVentasAsync(DtoFiltroVentasRequest? request)
    {
        request ??= new DtoFiltroVentasRequest();

        var rango = ValidacionHelper.ParsearRangoFechas(request.FechaInicioStr, request.FechaFinStr);
        if (!rango.Valido)
            return Respuesta<List<DtoVentaOro>>.Fail(rango.Error!, "warning", []);

        if (request.IdEstadoPago is < 0 or > 3)
            return Respuesta<List<DtoVentaOro>>.Fail("El estado de pago seleccionado no es válido.", "warning", []);

        int idEmpresa = Math.Max(0, request.IdEmpresa);
        string? buscar = ValidacionHelper.LimpiarOpcional(request.Buscar);

        return await ventaOroRepository.ListarVentasAsync(
            rango.FechaInicio,
            rango.FechaFin,
            idEmpresa,
            request.IdEstadoPago,
            buscar,
            request.SoloActivos);
    }

    public async Task<Respuesta<DtoVentaCompleta>> ObtenerVentaCompletaAsync(int idVenta)
    {
        if (idVenta <= 0)
            return Respuesta<DtoVentaCompleta>.Fail("El identificador de la venta no es válido.", "warning");

        return await ventaOroRepository.ObtenerVentaCompletaAsync(idVenta);
    }

    public async Task<Respuesta<DtoPagoVentaRegistrado>> RegistrarPagoAsync(DtoRegistrarPagoVenta pago, int idUsuario)
    {
        if (pago is null)
            return Respuesta<DtoPagoVentaRegistrado>.Fail("No se recibieron los datos del pago.", "warning");

        if (idUsuario <= 0)
            return Respuesta<DtoPagoVentaRegistrado>.Fail("Usuario no válido para registrar el pago.", "warning");

        if (pago.IdVenta <= 0)
            return Respuesta<DtoPagoVentaRegistrado>.Fail("Debe indicar una venta válida.", "warning");

        if (pago.MontoPagado <= 0)
            return Respuesta<DtoPagoVentaRegistrado>.Fail("El monto a registrar debe ser mayor a 0.", "warning");

        pago.TipoPago = ValidacionHelper.NormalizarTipoPago(pago.TipoPago) ?? string.Empty;
        if (string.IsNullOrEmpty(pago.TipoPago))
            return Respuesta<DtoPagoVentaRegistrado>.Fail("El tipo de pago debe ser Efectivo o QR.", "warning");

        pago.MontoPagado = ValidacionHelper.RedondearBs(pago.MontoPagado);
        pago.Observacion = ValidacionHelper.LimpiarOpcional(pago.Observacion);

        if (pago.Observacion is not null && pago.Observacion.Length > 250)
            return Respuesta<DtoPagoVentaRegistrado>.Fail("La observación no puede superar los 250 caracteres.", "warning");

        return await ventaOroRepository.RegistrarPagoAsync(pago, idUsuario);
    }

    public async Task<Respuesta<bool>> AnularPagoAsync(DtoAnularPagoVenta dto)
    {
        if (dto is null || dto.IdPagoVenta <= 0)
            return Respuesta<bool>.Fail("Debe indicar el pago que desea anular.", "warning", false);

        string motivo = ValidacionHelper.LimpiarOpcional(dto.Motivo) ?? string.Empty;
        if (string.IsNullOrWhiteSpace(motivo))
            return Respuesta<bool>.Fail("Debe ingresar el motivo de anulación del pago.", "warning", false);

        if (motivo.Length > 200)
            return Respuesta<bool>.Fail("El motivo de anulación no puede superar los 200 caracteres.", "warning", false);

        return await ventaOroRepository.AnularPagoAsync(dto.IdPagoVenta, motivo);
    }

    public async Task<Respuesta<bool>> AnularVentaAsync(DtoAnularVentaOro dto)
    {
        if (dto is null || dto.IdVenta <= 0)
            return Respuesta<bool>.Fail("Debe indicar la venta que desea anular.", "warning", false);

        string motivo = ValidacionHelper.LimpiarOpcional(dto.Motivo) ?? string.Empty;
        if (string.IsNullOrWhiteSpace(motivo))
            return Respuesta<bool>.Fail("Debe ingresar el motivo de anulación de la venta.", "warning", false);

        if (motivo.Length > 200)
            return Respuesta<bool>.Fail("El motivo de anulación no puede superar los 200 caracteres.", "warning", false);

        return await ventaOroRepository.AnularVentaAsync(dto.IdVenta, motivo);
    }
}
