using CapaApplication.DTOs;
using CapaApplication.Responses;

namespace CapaApplication.Interfaces;

public interface IUsuarioRepository
{
    Task<Respuesta<List<DtoRol>>> ListaRolesAsync();
    Task<Respuesta<DtoUsuarioLogin>> LoginUsuarioAsync(string correo);
    Task<Respuesta<List<DtoUsuarioListado>>> ListaUsuariosAsync();
    Task<Respuesta<int>> GuardarOrEditUsuarioAsync(DtoGuardarUsuario usuario);
    Task<Respuesta<int>> CambiarPasswordUsuarioAsync(DtoCambiarPasswordUsuario usuario);
    Task<Respuesta<List<DtoControlAcceso>>> ListarControlAccesoAsync(DateTime? fechaInicio, DateTime? fechaFin, int idUsuario = 0);
    Task RegistrarAccesoAsync(int idUsuario, string? direccionIP = null, bool exitoso = true);
}
