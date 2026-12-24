using CapaApplication.DTOs;
using CapaApplication.Responses;

namespace CapaApplication.Interfaces;

public interface IVentaOroRepository
{
    Task<Respuesta<DtoVentaRegistrada>> RegistrarVentaAsync(DtoRegistrarVentaOro venta, int idUsuario);

    Task<Respuesta<List<DtoVentaOro>>> ListarVentasAsync(
        DateTime? fechaInicio,
        DateTime? fechaFin,
        int idEmpresa,
        int idEstadoPago,
        string? buscar,
        bool soloActivos);

    Task<Respuesta<DtoVentaCompleta>> ObtenerVentaCompletaAsync(int idVenta);
    Task<Respuesta<DtoPagoVentaRegistrado>> RegistrarPagoAsync(DtoRegistrarPagoVenta pago, int idUsuario);
    Task<Respuesta<bool>> AnularPagoAsync(int idPagoVenta, string motivo);
    Task<Respuesta<bool>> AnularVentaAsync(int idVenta, string motivo);
}
