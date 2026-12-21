using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using System.Globalization;

namespace CapaApplication.Services;

public class UsuarioService(IUsuarioRepository usuarioRepository, IPasswordHelper passwordHelper)
{
    public Task<Respuesta<List<DtoRol>>> ListaRolesAsync() =>
        usuarioRepository.ListaRolesAsync();

    public Task<Respuesta<List<DtoUsuarioListado>>> ListaUsuariosAsync() =>
        usuarioRepository.ListaUsuariosAsync();

    public async Task<Respuesta<int>> GuardarOrEditUsuarioAsync(DtoGuardarUsuario usuario)
    {
        if (usuario is null)
            return Respuesta<int>.Fail("No se recibieron los datos del usuario.", "warning", 0);

        usuario.Nombres = usuario.Nombres?.Trim() ?? string.Empty;
        usuario.Apellidos = usuario.Apellidos?.Trim() ?? string.Empty;
        usuario.NroCi = usuario.NroCi?.Trim() ?? string.Empty;
        usuario.Correo = usuario.Correo?.Trim().ToLowerInvariant() ?? string.Empty;

        if (usuario.IdRol <= 0)
            return Respuesta<int>.Fail("Debe seleccionar un rol válido.", "warning", 0);

        if (string.IsNullOrWhiteSpace(usuario.Nombres))
            return Respuesta<int>.Fail("El campo Nombres es obligatorio.", "warning", 0);

        if (string.IsNullOrWhiteSpace(usuario.Apellidos))
            return Respuesta<int>.Fail("El campo Apellidos es obligatorio.", "warning", 0);

        if (string.IsNullOrWhiteSpace(usuario.NroCi))
            return Respuesta<int>.Fail("El número de CI es obligatorio.", "warning", 0);

        if (string.IsNullOrWhiteSpace(usuario.Correo) || !usuario.Correo.Contains('@'))
            return Respuesta<int>.Fail("Debe ingresar un correo electrónico válido.", "warning", 0);

        if (usuario.IdUsuario == 0)
        {
            usuario.PasswordHash = passwordHelper.Hash(usuario.NroCi);
        }
        else
        {
            usuario.PasswordHash = null;
        }

        return await usuarioRepository.GuardarOrEditUsuarioAsync(usuario);
    }

    public async Task<Respuesta<List<DtoControlAcceso>>> ListarControlAccesoAsync(DtoFiltroRequest request)
    {
        DateTime? fInicio = null;
        DateTime? fFin = null;

        if (!string.IsNullOrWhiteSpace(request.FechaInicioStr))
        {
            if (!DateTime.TryParseExact(request.FechaInicioStr.Trim(), "dd/MM/yyyy", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTime dtIni))
            {
                return Respuesta<List<DtoControlAcceso>>.Fail("Fecha de inicio no válida.", "warning", []);
            }
            fInicio = dtIni;
        }

        if (!string.IsNullOrWhiteSpace(request.FechaFinStr))
        {
            if (!DateTime.TryParseExact(request.FechaFinStr.Trim(), "dd/MM/yyyy", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTime dtFin))
            {
                return Respuesta<List<DtoControlAcceso>>.Fail("Fecha de fin no válida.", "warning", []);
            }
            fFin = dtFin;
        }

        if (fInicio.HasValue && fFin.HasValue && fInicio.Value > fFin.Value)
        {
            return Respuesta<List<DtoControlAcceso>>.Fail("La fecha de inicio no puede ser mayor que la fecha de fin.", "warning", []);
        }

        return await usuarioRepository.ListarControlAccesoAsync(fInicio, fFin, request.IdUsuario);
    }
}
