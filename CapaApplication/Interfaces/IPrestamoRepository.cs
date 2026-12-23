using CapaApplication.DTOs;
using CapaApplication.Responses;

namespace CapaApplication.Interfaces;

public interface IPrestamoRepository
{
    Task<Respuesta<DtoPrestamoRegistrado>> RegistrarPrestamoAsync(
        DtoRegistrarPrestamo prestamo,
        DateTime fechaCancelacion,
        int idUsuario);

    Task<Respuesta<List<DtoPrestamo>>> ListarPrestamosAsync(
        DateTime? fechaInicio,
        DateTime? fechaFin,
        int idCliente,
        int idEstadoPago,
        bool soloDeudores,
        string? buscar,
        bool soloActivos);

    Task<Respuesta<DtoPrestamoCompleto>> ObtenerPrestamoCompletoAsync(int idPrestamo);
    Task<Respuesta<DtoHistorialPrestamosCliente>> HistorialPorClienteAsync(int idCliente);
    Task<Respuesta<DtoPagoPrestamoRegistrado>> RegistrarPagoAsync(DtoRegistrarPagoPrestamo pago, int idUsuario);
    Task<Respuesta<bool>> AnularPagoAsync(int idPagoPrestamo, string motivo);
    Task<Respuesta<bool>> AnularPrestamoAsync(int idPrestamo, string motivo);
}
