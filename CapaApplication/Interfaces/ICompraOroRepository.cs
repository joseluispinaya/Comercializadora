using CapaApplication.DTOs;
using CapaApplication.Responses;

namespace CapaApplication.Interfaces;

public interface ICompraOroRepository
{
    Task<Respuesta<DtoCompraRegistrada>> RegistrarCompraAsync(DtoRegistrarCompraOro compra, int idUsuario);
    Task<Respuesta<List<DtoCompraOro>>> ListarComprasAsync(
        DateTime? fechaInicio,
        DateTime? fechaFin,
        int idCliente,
        string? tipoPago,
        string? buscar,
        bool soloActivos);
    Task<Respuesta<DtoCompraOro>> ObtenerCompraPorIdAsync(int idCompra);
    Task<Respuesta<bool>> AnularCompraAsync(int idCompra, string motivo);
}
