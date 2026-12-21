using CapaApplication.DTOs;
using CapaApplication.Responses;

namespace CapaApplication.Interfaces;

public interface IPrecioOroRepository
{
    Task<Respuesta<DtoPrecioOro>> ObtenerPrecioOroVigenteAsync();
    Task<Respuesta<int>> RegistrarPrecioOroAsync(DtoRegistrarPrecioOro precio, int idUsuario);
    Task<Respuesta<List<DtoPrecioOro>>> ListarHistorialPrecioOroAsync(DateTime? fechaInicio, DateTime? fechaFin);
}
