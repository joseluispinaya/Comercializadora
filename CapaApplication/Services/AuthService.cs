using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;

namespace CapaApplication.Services;

public class AuthService(IUsuarioRepository usuarioRepository, IPasswordHelper passwordHelper)
{
    public async Task<Respuesta<DtoUsuarioLogin>> LoginAsync(DtoLoginRequest request, string? direccionIP)
    {
        if (request is null ||
            string.IsNullOrWhiteSpace(request.Correo) ||
            string.IsNullOrWhiteSpace(request.Password))
        {
            return Respuesta<DtoUsuarioLogin>.Fail("Debe ingresar su correo y contraseña.");
        }

        var rpt = await usuarioRepository.LoginUsuarioAsync(request.Correo.Trim());

        if (!rpt.Estado || rpt.Data is null)
        {
            return Respuesta<DtoUsuarioLogin>.Fail("El correo o la contraseña no son válidos.");
        }

        var usuario = rpt.Data;

        if (!usuario.Activo)
        {
            await usuarioRepository.RegistrarAccesoAsync(usuario.IdUsuario, direccionIP, exitoso: false);
            return Respuesta<DtoUsuarioLogin>.Fail(
                "Su cuenta se encuentra inactiva. Contacte al Responsable de Unidad.");
        }

        if (!passwordHelper.Verify(request.Password, usuario.PasswordHash))
        {
            await usuarioRepository.RegistrarAccesoAsync(usuario.IdUsuario, direccionIP, exitoso: false);
            return Respuesta<DtoUsuarioLogin>.Fail("El correo o la contraseña no son válidos.");
        }

        await usuarioRepository.RegistrarAccesoAsync(usuario.IdUsuario, direccionIP, exitoso: true);

        // Limpiamos el hash por seguridad antes de devolver el DTO al controlador
        usuario.PasswordHash = string.Empty;

        return Respuesta<DtoUsuarioLogin>.Ok(usuario, $"Bienvenido, {usuario.NombreCompleto}.");
    }
}
