using System.Globalization;

namespace CapaApplication.Helpers;

public static class ValidacionHelper
{
    private const string FormatoFecha = "dd/MM/yyyy";

    private static readonly HashSet<string> TiposPagoPermitidos = new(StringComparer.OrdinalIgnoreCase)
    {
        "Efectivo", "QR"
    };

    public static string? NormalizarTipoPago(string? tipoPago)
    {
        if (string.IsNullOrWhiteSpace(tipoPago))
            return null;

        var limpio = tipoPago.Trim();
        if (!TiposPagoPermitidos.Contains(limpio))
            return null;

        return limpio.Equals("QR", StringComparison.OrdinalIgnoreCase) ? "QR" : "Efectivo";
    }

    public static string? LimpiarOpcional(string? texto) =>
        string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();

    public static decimal RedondearBs(decimal monto) =>
        Math.Round(monto, 2, MidpointRounding.AwayFromZero);

    public static decimal RedondearGramos(decimal gramos) =>
        Math.Round(gramos, 3, MidpointRounding.AwayFromZero);

    public static bool TryParseFecha(string? fechaStr, out DateTime fecha)
    {
        if (string.IsNullOrWhiteSpace(fechaStr))
        {
            fecha = default;
            return false;
        }

        return DateTime.TryParseExact(
            fechaStr.Trim(),
            FormatoFecha,
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out fecha);
    }

    public static (bool Valido, DateTime? FechaInicio, DateTime? FechaFin, string? Error) ParsearRangoFechas(
        string? fechaInicioStr,
        string? fechaFinStr)
    {
        DateTime? fInicio = null;
        DateTime? fFin = null;

        if (!string.IsNullOrWhiteSpace(fechaInicioStr))
        {
            if (!TryParseFecha(fechaInicioStr, out var dtIni))
                return (false, null, null, "La fecha de inicio no es válida (dd/MM/yyyy).");

            fInicio = dtIni.Date;
        }

        if (!string.IsNullOrWhiteSpace(fechaFinStr))
        {
            if (!TryParseFecha(fechaFinStr, out var dtFin))
                return (false, null, null, "La fecha de fin no es válida (dd/MM/yyyy).");

            fFin = dtFin.Date;
        }

        if (fInicio.HasValue && fFin.HasValue && fInicio.Value > fFin.Value)
            return (false, null, null, "La fecha de inicio no puede ser mayor que la fecha de fin.");

        return (true, fInicio, fFin, null);
    }
}
