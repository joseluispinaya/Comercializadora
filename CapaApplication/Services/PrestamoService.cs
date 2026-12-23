using CapaApplication.DTOs;
using CapaApplication.Helpers;
using CapaApplication.Interfaces;
using CapaApplication.Responses;

namespace CapaApplication.Services;

public class PrestamoService(IPrestamoRepository prestamoRepository)
{
    public async Task<Respuesta<DtoPrestamoRegistrado>> RegistrarPrestamoAsync(DtoRegistrarPrestamo prestamo, int idUsuario)
    {
        if (prestamo is null)
            return Respuesta<DtoPrestamoRegistrado>.Fail("No se recibieron los datos del préstamo.", "warning");

        if (idUsuario <= 0)
            return Respuesta<DtoPrestamoRegistrado>.Fail("Usuario no válido para registrar el préstamo.", "warning");

        if (prestamo.IdCliente <= 0)
            return Respuesta<DtoPrestamoRegistrado>.Fail("Debe seleccionar un cliente válido.", "warning");

        if (prestamo.MontoCapital <= 0)
            return Respuesta<DtoPrestamoRegistrado>.Fail("El monto de capital debe ser mayor a 0.", "warning");

        if (prestamo.MontoInteres < 0)
            return Respuesta<DtoPrestamoRegistrado>.Fail("El monto de interés no puede ser negativo.", "warning");

        if (!ValidacionHelper.TryParseFecha(prestamo.FechaCancelacionStr, out var fechaCancelacion))
            return Respuesta<DtoPrestamoRegistrado>.Fail("Debe ingresar una fecha de cancelación válida (dd/MM/yyyy).", "warning");


        prestamo.MontoCapital = ValidacionHelper.RedondearBs(prestamo.MontoCapital);
        prestamo.MontoInteres = ValidacionHelper.RedondearBs(prestamo.MontoInteres);
        prestamo.Garantia = ValidacionHelper.LimpiarOpcional(prestamo.Garantia);
        prestamo.Observacion = ValidacionHelper.LimpiarOpcional(prestamo.Observacion);

        if (prestamo.Garantia is not null && prestamo.Garantia.Length > 300)
            return Respuesta<DtoPrestamoRegistrado>.Fail("La descripción de la garantía no puede superar los 300 caracteres.", "warning");

        if (prestamo.Observacion is not null && prestamo.Observacion.Length > 300)
            return Respuesta<DtoPrestamoRegistrado>.Fail("La observación no puede superar los 300 caracteres.", "warning");

        return await prestamoRepository.RegistrarPrestamoAsync(prestamo, fechaCancelacion.Date, idUsuario);
    }

    public async Task<Respuesta<List<DtoPrestamo>>> ListarPrestamosAsync(DtoFiltroPrestamosRequest? request)
    {
        request ??= new DtoFiltroPrestamosRequest();

        var rango = ValidacionHelper.ParsearRangoFechas(request.FechaInicioStr, request.FechaFinStr);
        if (!rango.Valido)
            return Respuesta<List<DtoPrestamo>>.Fail(rango.Error!, "warning", []);

        if (request.IdEstadoPago is < 0 or > 3)
            return Respuesta<List<DtoPrestamo>>.Fail("El estado de pago seleccionado no es válido.", "warning", []);

        int idCliente = Math.Max(0, request.IdCliente);
        string? buscar = ValidacionHelper.LimpiarOpcional(request.Buscar);

        return await prestamoRepository.ListarPrestamosAsync(
            rango.FechaInicio,
            rango.FechaFin,
            idCliente,
            request.IdEstadoPago,
            request.SoloDeudores,
            buscar,
            request.SoloActivos);
    }

    public async Task<Respuesta<DtoPrestamoCompleto>> ObtenerPrestamoCompletoAsync(int idPrestamo)
    {
        if (idPrestamo <= 0)
            return Respuesta<DtoPrestamoCompleto>.Fail("El identificador del préstamo no es válido.", "warning");

        return await prestamoRepository.ObtenerPrestamoCompletoAsync(idPrestamo);
    }

    public async Task<Respuesta<DtoHistorialPrestamosCliente>> HistorialPorClienteAsync(int idCliente)
    {
        if (idCliente <= 0)
            return Respuesta<DtoHistorialPrestamosCliente>.Fail("Debe seleccionar un cliente válido.", "warning");

        return await prestamoRepository.HistorialPorClienteAsync(idCliente);
    }

    public async Task<Respuesta<DtoPagoPrestamoRegistrado>> RegistrarPagoAsync(DtoRegistrarPagoPrestamo pago, int idUsuario)
    {
        if (pago is null)
            return Respuesta<DtoPagoPrestamoRegistrado>.Fail("No se recibieron los datos del pago.", "warning");

        if (idUsuario <= 0)
            return Respuesta<DtoPagoPrestamoRegistrado>.Fail("Usuario no válido para registrar el pago.", "warning");

        if (pago.IdPrestamo <= 0)
            return Respuesta<DtoPagoPrestamoRegistrado>.Fail("Debe indicar un préstamo válido.", "warning");

        if (pago.MontoPagado <= 0)
            return Respuesta<DtoPagoPrestamoRegistrado>.Fail("El monto a abonar debe ser mayor a 0.", "warning");

        pago.TipoPago = ValidacionHelper.NormalizarTipoPago(pago.TipoPago) ?? string.Empty;
        if (string.IsNullOrEmpty(pago.TipoPago))
            return Respuesta<DtoPagoPrestamoRegistrado>.Fail("El tipo de pago debe ser Efectivo o QR.", "warning");

        pago.MontoPagado = ValidacionHelper.RedondearBs(pago.MontoPagado);
        pago.Observacion = ValidacionHelper.LimpiarOpcional(pago.Observacion);

        if (pago.Observacion is not null && pago.Observacion.Length > 250)
            return Respuesta<DtoPagoPrestamoRegistrado>.Fail("La observación no puede superar los 250 caracteres.", "warning");

        return await prestamoRepository.RegistrarPagoAsync(pago, idUsuario);
    }

    public async Task<Respuesta<bool>> AnularPagoAsync(DtoAnularPagoPrestamo dto)
    {
        if (dto is null || dto.IdPagoPrestamo <= 0)
            return Respuesta<bool>.Fail("Debe indicar el abono que desea anular.", "warning", false);

        string motivo = dto.Motivo?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(motivo))
            return Respuesta<bool>.Fail("Debe ingresar el motivo de anulación del abono.", "warning", false);

        if (motivo.Length > 200)
            return Respuesta<bool>.Fail("El motivo de anulación no puede superar los 200 caracteres.", "warning", false);

        return await prestamoRepository.AnularPagoAsync(dto.IdPagoPrestamo, motivo);
    }

    public async Task<Respuesta<bool>> AnularPrestamoAsync(DtoAnularPrestamo dto)
    {
        if (dto is null || dto.IdPrestamo <= 0)
            return Respuesta<bool>.Fail("Debe indicar el préstamo que desea anular.", "warning", false);

        string motivo = dto.Motivo?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(motivo))
            return Respuesta<bool>.Fail("Debe ingresar el motivo de anulación del préstamo.", "warning", false);

        if (motivo.Length > 200)
            return Respuesta<bool>.Fail("El motivo de anulación no puede superar los 200 caracteres.", "warning", false);

        return await prestamoRepository.AnularPrestamoAsync(dto.IdPrestamo, motivo);
    }
}
