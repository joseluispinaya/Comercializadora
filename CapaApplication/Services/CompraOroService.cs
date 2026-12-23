using CapaApplication.DTOs;
using CapaApplication.Helpers;
using CapaApplication.Interfaces;
using CapaApplication.Responses;

namespace CapaApplication.Services;

public class CompraOroService(ICompraOroRepository compraOroRepository)
{
    public async Task<Respuesta<DtoCompraRegistrada>> RegistrarCompraAsync(DtoRegistrarCompraOro compra, int idUsuario)
    {
        if (compra is null)
            return Respuesta<DtoCompraRegistrada>.Fail("No se recibieron los datos de la compra.", "warning");

        if (idUsuario <= 0)
            return Respuesta<DtoCompraRegistrada>.Fail("Usuario no válido para registrar la compra.", "warning");

        if (compra.IdCliente <= 0)
            return Respuesta<DtoCompraRegistrada>.Fail("Debe seleccionar un cliente válido.", "warning");

        if (compra.CantidadGramos <= 0)
            return Respuesta<DtoCompraRegistrada>.Fail("La cantidad en gramos debe ser mayor a 0.", "warning");

        if (compra.PrecioGramo <= 0)
            return Respuesta<DtoCompraRegistrada>.Fail("El precio por gramo debe ser mayor a 0.", "warning");

        compra.TipoPago = ValidacionHelper.NormalizarTipoPago(compra.TipoPago) ?? string.Empty;
        if (string.IsNullOrEmpty(compra.TipoPago))
            return Respuesta<DtoCompraRegistrada>.Fail("El tipo de pago debe ser Efectivo o QR.", "warning");

        compra.CantidadGramos = ValidacionHelper.RedondearGramos(compra.CantidadGramos);
        compra.PrecioGramo = ValidacionHelper.RedondearBs(compra.PrecioGramo);

        compra.TotalBs = compra.TotalBs.HasValue && compra.TotalBs.Value > 0
            ? ValidacionHelper.RedondearBs(compra.TotalBs.Value)
            : ValidacionHelper.RedondearBs(compra.CantidadGramos * compra.PrecioGramo);

        if (compra.TotalBs <= 0)
            return Respuesta<DtoCompraRegistrada>.Fail("El total en Bolivianos debe ser mayor a 0.", "warning");

        compra.Observacion = ValidacionHelper.LimpiarOpcional(compra.Observacion);
        if (compra.Observacion is not null && compra.Observacion.Length > 300)
            return Respuesta<DtoCompraRegistrada>.Fail("La observación no puede superar los 300 caracteres.", "warning");

        return await compraOroRepository.RegistrarCompraAsync(compra, idUsuario);
    }

    public async Task<Respuesta<List<DtoCompraOro>>> ListarComprasAsync(DtoFiltroComprasRequest? request)
    {
        request ??= new DtoFiltroComprasRequest();

        var rango = ValidacionHelper.ParsearRangoFechas(request.FechaInicioStr, request.FechaFinStr);
        if (!rango.Valido)
            return Respuesta<List<DtoCompraOro>>.Fail(rango.Error!, "warning", []);

        string? tipoPago = null;
        if (!string.IsNullOrWhiteSpace(request.TipoPago))
        {
            tipoPago = ValidacionHelper.NormalizarTipoPago(request.TipoPago);
            if (tipoPago is null)
                return Respuesta<List<DtoCompraOro>>.Fail("El filtro de tipo de pago no es válido.", "warning", []);
        }

        int idCliente = Math.Max(0, request.IdCliente);
        string? buscar = ValidacionHelper.LimpiarOpcional(request.Buscar);

        return await compraOroRepository.ListarComprasAsync(
            rango.FechaInicio,
            rango.FechaFin,
            idCliente,
            tipoPago,
            buscar,
            request.SoloActivos);
    }

    public async Task<Respuesta<DtoCompraOro>> ObtenerCompraPorIdAsync(int idCompra)
    {
        if (idCompra <= 0)
            return Respuesta<DtoCompraOro>.Fail("El identificador de la compra no es válido.", "warning");

        return await compraOroRepository.ObtenerCompraPorIdAsync(idCompra);
    }

    public async Task<Respuesta<bool>> AnularCompraAsync(DtoAnularCompraOro dto)
    {
        if (dto is null || dto.IdCompra <= 0)
            return Respuesta<bool>.Fail("Debe indicar la compra que desea anular.", "warning", false);

        string motivo = dto.Motivo?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(motivo))
            return Respuesta<bool>.Fail("Debe ingresar el motivo de anulación.", "warning", false);

        if (motivo.Length > 200)
            return Respuesta<bool>.Fail("El motivo de anulación no puede superar los 200 caracteres.", "warning", false);

        return await compraOroRepository.AnularCompraAsync(dto.IdCompra, motivo);
    }
}
