using CapaApplication.DTOs;
using CapaApplication.Responses;

namespace CapaApplication.Interfaces;

public interface IClienteRepository
{
    Task<Respuesta<bool>> GuardarOrEditAsync(DtoGuardarCliente cliente);
    Task<Respuesta<DtoPaginado<DtoCliente>>> ListarPaginadoAsync(int omitir, int tamanoPagina, string? buscar);
    Task<Respuesta<List<DtoCliente>>> FiltrarAsync(string busqueda);
    Task<Respuesta<DtoCliente>> ObtenerPorCiAsync(string nroCi);
}
