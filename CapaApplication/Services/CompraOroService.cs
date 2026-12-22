using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using System.Globalization;

namespace CapaApplication.Services;

public class CompraOroService(ICompraOroRepository compraOroRepository)
{
    private static readonly HashSet<string> TiposPagoPermitidos = new(StringComparer.OrdinalIgnoreCase)
    {
        "Efectivo", "QR"
    };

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

        compra.TipoPago = NormalizarTipoPago(compra.TipoPago) ?? string.Empty;
        if (string.IsNullOrEmpty(compra.TipoPago))
            return Respuesta<DtoCompraRegistrada>.Fail("El tipo de pago debe ser Efectivo o QR.", "warning");

        compra.CantidadGramos = Math.Round(compra.CantidadGramos, 3, MidpointRounding.AwayFromZero);
        compra.PrecioGramo = Math.Round(compra.PrecioGramo, 2, MidpointRounding.AwayFromZero);

        if (compra.TotalBs.HasValue && compra.TotalBs.Value > 0)
        {
            compra.TotalBs = Math.Round(compra.TotalBs.Value, 2, MidpointRounding.AwayFromZero);
        }
        else
        {
            compra.TotalBs = Math.Round(compra.CantidadGramos * compra.PrecioGramo, 2, MidpointRounding.AwayFromZero);
        }

        if (compra.TotalBs <= 0)
            return Respuesta<DtoCompraRegistrada>.Fail("El total en Bolivianos debe ser mayor a 0.", "warning");

        compra.Observacion = string.IsNullOrWhiteSpace(compra.Observacion) ? null : compra.Observacion.Trim();
        if (compra.Observacion is not null && compra.Observacion.Length > 300)
            return Respuesta<DtoCompraRegistrada>.Fail("La observación no puede superar los 300 caracteres.", "warning");

        return await compraOroRepository.RegistrarCompraAsync(compra, idUsuario);
    }

    public async Task<Respuesta<List<DtoCompraOro>>> ListarComprasAsync(DtoFiltroComprasRequest? request)
    {
        request ??= new DtoFiltroComprasRequest();

        DateTime? fInicio = null;
        DateTime? fFin = null;

        if (!string.IsNullOrWhiteSpace(request.FechaInicioStr))
        {
            if (!DateTime.TryParseExact(
                    request.FechaInicioStr.Trim(),
                    "dd/MM/yyyy",
                    CultureInfo.InvariantCulture,
                    DateTimeStyles.None,
                    out var dtIni))
            {
                return Respuesta<List<DtoCompraOro>>.Fail("La fecha de inicio no es válida (dd/MM/yyyy).", "warning", []);
            }
            fInicio = dtIni;
        }

        if (!string.IsNullOrWhiteSpace(request.FechaFinStr))
        {
            if (!DateTime.TryParseExact(
                    request.FechaFinStr.Trim(),
                    "dd/MM/yyyy",
                    CultureInfo.InvariantCulture,
                    DateTimeStyles.None,
                    out var dtFin))
            {
                return Respuesta<List<DtoCompraOro>>.Fail("La fecha de fin no es válida (dd/MM/yyyy).", "warning", []);
            }
            fFin = dtFin;
        }

        if (fInicio.HasValue && fFin.HasValue && fInicio.Value > fFin.Value)
            return Respuesta<List<DtoCompraOro>>.Fail("La fecha de inicio no puede ser mayor que la fecha de fin.", "warning", []);

        string? tipoPago = null;
        if (!string.IsNullOrWhiteSpace(request.TipoPago))
        {
            tipoPago = NormalizarTipoPago(request.TipoPago);
            if (tipoPago is null)
                return Respuesta<List<DtoCompraOro>>.Fail("El filtro de tipo de pago no es válido.", "warning", []);
        }

        int idCliente = Math.Max(0, request.IdCliente);
        string? buscar = string.IsNullOrWhiteSpace(request.Buscar) ? null : request.Buscar.Trim();

        return await compraOroRepository.ListarComprasAsync(
            fInicio,
            fFin,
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

    private static string? NormalizarTipoPago(string? tipoPago)
    {
        if (string.IsNullOrWhiteSpace(tipoPago))
            return null;

        var limpio = tipoPago.Trim();
        if (!TiposPagoPermitidos.Contains(limpio))
            return null;

        return limpio.Equals("QR", StringComparison.OrdinalIgnoreCase) ? "QR" : "Efectivo";
    }
}
