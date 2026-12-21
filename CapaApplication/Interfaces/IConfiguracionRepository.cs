using CapaApplication.DTOs;
using CapaApplication.Responses;

namespace CapaApplication.Interfaces;

public interface IConfiguracionRepository
{
    Task<Respuesta<DtoConfiguracion>> ObtenerConfiguracionAsync();
    Task<Respuesta<bool>> GuardarConfiguracionAsync(DtoGuardarConfiguracion config, int idUsuario);
}
