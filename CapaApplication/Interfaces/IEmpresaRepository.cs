using CapaApplication.DTOs;
using CapaApplication.Responses;

namespace CapaApplication.Interfaces;

public interface IEmpresaRepository
{
    Task<Respuesta<bool>> GuardarOrEditAsync(DtoGuardarEmpresa empresa);
    Task<Respuesta<List<DtoEmpresa>>> ListarAsync(bool soloActivos = false);
    Task<Respuesta<List<DtoEmpresa>>> FiltrarAsync(string busqueda);
}
