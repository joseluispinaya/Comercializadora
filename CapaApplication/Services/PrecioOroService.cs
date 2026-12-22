using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using System.Globalization;

namespace CapaApplication.Services;

public class PrecioOroService(IPrecioOroRepository precioOroRepository)
{
    public Task<Respuesta<DtoPrecioOro>> ObtenerPrecioOroVigenteAsync() =>
        precioOroRepository.ObtenerPrecioOroVigenteAsync();

    public async Task<Respuesta<int>> RegistrarPrecioOroAsync(DtoRegistrarPrecioOro precio, int idUsuario)
    {
        if (precio is null)
            return Respuesta<int>.Fail("No se recibieron los datos del precio del oro.", "warning", 0);

        if (idUsuario <= 0)
            return Respuesta<int>.Fail("Usuario no válido para registrar el precio.", "warning", 0);

        if (precio.PrecioCompraGramo <= 0)
            return Respuesta<int>.Fail("El precio de compra por gramo debe ser mayor a 0.", "warning", 0);

        if (precio.PrecioReferenciaBolsa.HasValue && precio.PrecioReferenciaBolsa.Value <= 0)
            return Respuesta<int>.Fail("El precio de referencia de bolsa debe ser mayor a 0.", "warning", 0);

        precio.Observacion = string.IsNullOrWhiteSpace(precio.Observacion) ? null : precio.Observacion.Trim();

        if (precio.Observacion is not null && precio.Observacion.Length > 200)
            return Respuesta<int>.Fail("La observación no puede superar los 200 caracteres.", "warning", 0);

        precio.PrecioCompraGramo = Math.Round(precio.PrecioCompraGramo, 2, MidpointRounding.AwayFromZero);

        if (precio.PrecioReferenciaBolsa.HasValue)
        {
            precio.PrecioReferenciaBolsa = Math.Round(precio.PrecioReferenciaBolsa.Value, 2, MidpointRounding.AwayFromZero);
        }

        return await precioOroRepository.RegistrarPrecioOroAsync(precio, idUsuario);
    }

    public async Task<Respuesta<List<DtoPrecioOro>>> ListarHistorialPrecioOroAsync(DtoFiltroFechasRequest? request)
    {
        request ??= new DtoFiltroFechasRequest();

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
                return Respuesta<List<DtoPrecioOro>>.Fail("La fecha de inicio no es válida (dd/MM/yyyy).", "warning", []);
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
                return Respuesta<List<DtoPrecioOro>>.Fail("La fecha de fin no es válida (dd/MM/yyyy).", "warning", []);
            }
            fFin = dtFin;
        }

        if (fInicio.HasValue && fFin.HasValue && fInicio.Value > fFin.Value)
            return Respuesta<List<DtoPrecioOro>>.Fail("La fecha de inicio no puede ser mayor que la fecha de fin.", "warning", []);

        return await precioOroRepository.ListarHistorialPrecioOroAsync(fInicio, fFin);
    }
}
