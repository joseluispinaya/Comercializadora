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


    public async Task<Respuesta<DtoUsuarioListado>> ActualizarMiPerfilAsync(
    int idUsuario,
    string correo,
    DtoActualizarMiPerfil? dto)
    {
        if (dto is null)
            return Respuesta<DtoUsuarioListado>.Fail("No se recibieron los datos a actualizar.", "warning");

        if (idUsuario <= 0 || string.IsNullOrWhiteSpace(correo))
            return Respuesta<DtoUsuarioListado>.Fail("Sesión no válida para actualizar el perfil.", "warning");

        string nombres = dto.Nombres?.Trim() ?? string.Empty;
        string apellidos = dto.Apellidos?.Trim() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(nombres))
            return Respuesta<DtoUsuarioListado>.Fail("El campo Nombres es obligatorio.", "warning");

        if (string.IsNullOrWhiteSpace(apellidos))
            return Respuesta<DtoUsuarioListado>.Fail("El campo Apellidos es obligatorio.", "warning");

        if (nombres.Length > 50 || apellidos.Length > 50)
            return Respuesta<DtoUsuarioListado>.Fail("Nombres y Apellidos no pueden superar los 50 caracteres.", "warning");

        var rptUsuario = await usuarioRepository.LoginUsuarioAsync(correo.Trim());

        if (!rptUsuario.Estado || rptUsuario.Data is null || !rptUsuario.Data.Activo || rptUsuario.Data.IdUsuario != idUsuario)
            return Respuesta<DtoUsuarioListado>.Fail("El usuario no existe o se encuentra inactivo.", "warning");

        var actual = rptUsuario.Data;

        // Si no hubo cambios reales, evitar una escritura innecesaria en BD
        if (actual.Nombres == nombres && actual.Apellidos == apellidos)
        {
            return Respuesta<DtoUsuarioListado>.Fail("No se detectaron cambios en sus nombres o apellidos.", "info");
        }

        // Armar DtoGuardarUsuario protegiendo rol, CI, correo y estado desde BD
        var dtoGuardar = new DtoGuardarUsuario
        {
            IdUsuario = actual.IdUsuario,
            IdRol = actual.IdRol,
            Nombres = nombres,
            Apellidos = apellidos,
            NroCi = actual.NroCi,
            Correo = actual.Correo,
            PasswordHash = null,
            Activo = actual.Activo
        };

        var rptGuardar = await usuarioRepository.GuardarOrEditUsuarioAsync(dtoGuardar);

        if (!rptGuardar.Estado)
        {
            return Respuesta<DtoUsuarioListado>.Fail(
                rptGuardar.Mensaje ?? "No fue posible actualizar tus datos personales.",
                rptGuardar.Valor ?? "warning");
        }

        var perfilActualizado = new DtoUsuarioListado
        {
            IdUsuario = actual.IdUsuario,
            IdRol = actual.IdRol,
            NombreRol = actual.NombreRol,
            Nombres = nombres,
            Apellidos = apellidos,
            NroCi = actual.NroCi,
            Correo = actual.Correo,
            Activo = actual.Activo
        };

        return Respuesta<DtoUsuarioListado>.Ok(perfilActualizado, "Tus datos personales fueron actualizados correctamente.");
    }

    public async Task<Respuesta<DtoUsuarioListado>> ObtenerPerfilAsync(int idUsuario, string correo)
    {
        if (idUsuario <= 0 || string.IsNullOrWhiteSpace(correo))
            return Respuesta<DtoUsuarioListado>.Fail("No se pudo identificar al usuario autenticado.", "warning");

        var rpt = await usuarioRepository.LoginUsuarioAsync(correo.Trim());

        if (!rpt.Estado || rpt.Data is null || !rpt.Data.Activo || rpt.Data.IdUsuario != idUsuario)
            return Respuesta<DtoUsuarioListado>.Fail("No se encontró la información del usuario activo.", "warning");

        var u = rpt.Data;
        var perfil = new DtoUsuarioListado
        {
            IdUsuario = u.IdUsuario,
            IdRol = u.IdRol,
            NombreRol = u.NombreRol,
            Nombres = u.Nombres,
            Apellidos = u.Apellidos,
            NroCi = u.NroCi,
            Correo = u.Correo,
            Activo = u.Activo
        };

        return Respuesta<DtoUsuarioListado>.Ok(perfil, "Usuario encontrado.");
    }

    public async Task<Respuesta<int>> CambiarMiPasswordAsync(int idUsuario, string correo, DtoCambiarMiPassword? dto)
    {
        if (dto is null)
            return Respuesta<int>.Fail("No se recibieron los datos de la contraseña.", "warning", 0);

        if (idUsuario <= 0 || string.IsNullOrWhiteSpace(correo))
            return Respuesta<int>.Fail("Sesión no válida para cambiar la contraseña.", "warning", 0);

        if (string.IsNullOrWhiteSpace(dto.PasswordActual))
            return Respuesta<int>.Fail("Debe ingresar su contraseña actual.", "warning", 0);

        if (string.IsNullOrWhiteSpace(dto.PasswordNueva))
            return Respuesta<int>.Fail("Debe ingresar la nueva contraseña.", "warning", 0);

        if (dto.PasswordNueva.Length < 7)
            return Respuesta<int>.Fail("La nueva contraseña debe tener como mínimo 7 caracteres.", "warning", 0);

        if (dto.PasswordNueva == dto.PasswordActual)
            return Respuesta<int>.Fail("La nueva contraseña no puede ser igual a la contraseña actual.", "warning", 0);

        var rpt = await usuarioRepository.LoginUsuarioAsync(correo.Trim());

        if (!rpt.Estado || rpt.Data is null || !rpt.Data.Activo || rpt.Data.IdUsuario != idUsuario)
            return Respuesta<int>.Fail("El usuario no existe o se encuentra inactivo.", "warning", 0);

        if (!passwordHelper.Verify(dto.PasswordActual, rpt.Data.PasswordHash))
            return Respuesta<int>.Fail("La contraseña actual es incorrecta.", "warning", 0);

        var dtoUpdate = new DtoCambiarPasswordUsuario
        {
            IdUsuario = idUsuario,
            PasswordHash = passwordHelper.Hash(dto.PasswordNueva)
        };

        return await usuarioRepository.CambiarPasswordUsuarioAsync(dtoUpdate);
    }

    public async Task<Respuesta<int>> RestablecerClaveAsync(string? correo)
    {
        if (string.IsNullOrWhiteSpace(correo))
            return Respuesta<int>.Fail("Debe enviar un correo.", "warning", 0);

        var rpt = await usuarioRepository.LoginUsuarioAsync(correo.Trim());

        if (!rpt.Estado || rpt.Data is null || !rpt.Data.Activo)
            return Respuesta<int>.Fail("El usuario no existe o se encuentra inactivo.", "warning", 0);

        var actual = rpt.Data;

        if (passwordHelper.Verify(actual.NroCi, actual.PasswordHash))
            return Respuesta<int>.Fail("La contraseña actual por defecto es su Nro Ci.", "info", 0);

        var dtoUpdate = new DtoCambiarPasswordUsuario
        {
            IdUsuario = actual.IdUsuario,
            PasswordHash = passwordHelper.Hash(actual.NroCi)
        };

        return await usuarioRepository.CambiarPasswordUsuarioAsync(dtoUpdate);
    }

    public async Task<Respuesta<DtoUsuarioLogin>> ObtenerUsuarioAsync(string correo)
    {
        if (string.IsNullOrWhiteSpace(correo))
        {
            return Respuesta<DtoUsuarioLogin>.Fail("Debe enviar un correo.");
        }

        var rpt = await usuarioRepository.LoginUsuarioAsync(correo.Trim());

        if (!rpt.Estado || rpt.Data is null)
        {
            return Respuesta<DtoUsuarioLogin>.Fail("El usuario no existe o el correo es incorrecto.");
        }

        var usuario = rpt.Data;
        usuario.PasswordHash = string.Empty;

        return Respuesta<DtoUsuarioLogin>.Ok(usuario, "Usuario encontrado.");
    }

}
