namespace CapaApplication.DTOs;

public class DtoRol
{
    public int IdRol { get; set; }
    public string NombreRol { get; set; } = string.Empty;
}

public class DtoLoginRequest
{
    public string Correo { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public bool Recordarme { get; set; }
}

public class DtoUsuarioLogin
{
    public int IdUsuario { get; set; }
    public int IdRol { get; set; }
    public string NombreRol { get; set; } = string.Empty;
    public string Nombres { get; set; } = string.Empty;
    public string Apellidos { get; set; } = string.Empty;
    public string NroCi { get; set; } = string.Empty;
    public string Correo { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public bool Activo { get; set; }
    public string NombreCompleto => $"{Nombres} {Apellidos}".Trim();
}

public class DtoUsuarioListado
{
    public int IdUsuario { get; set; }
    public int IdRol { get; set; }
    public string NombreRol { get; set; } = string.Empty;
    public string Nombres { get; set; } = string.Empty;
    public string Apellidos { get; set; } = string.Empty;
    public string NroCi { get; set; } = string.Empty;
    public string Correo { get; set; } = string.Empty;
    public bool Activo { get; set; }
    public string FechaCreacionLocal { get; set; } = string.Empty;
    public string NombreCompleto => $"{Nombres} {Apellidos}".Trim();
}

public class DtoGuardarUsuario
{
    public int IdUsuario { get; set; }
    public int IdRol { get; set; }
    public string Nombres { get; set; } = string.Empty;
    public string Apellidos { get; set; } = string.Empty;
    public string NroCi { get; set; } = string.Empty;
    public string Correo { get; set; } = string.Empty;
    public string? PasswordHash { get; set; }
    public bool Activo { get; set; }
}

public class DtoCambiarPasswordUsuario
{
    public int IdUsuario { get; set; }
    public string PasswordHash { get; set; } = string.Empty;
}

public class DtoControlAcceso
{
    public int IdAcceso { get; set; }
    public int IdUsuario { get; set; }
    public string Usuario { get; set; } = string.Empty;
    public string NombreRol { get; set; } = string.Empty;
    public string FechaHoraLocal { get; set; } = string.Empty;
    public string DireccionIP { get; set; } = string.Empty;
    public bool Exitoso { get; set; }
}

public class DtoCambiarMiPassword
{
    public string PasswordActual { get; set; } = string.Empty;
    public string PasswordNueva { get; set; } = string.Empty;
}

public class DtoActualizarMiPerfil
{
    public string Nombres { get; set; } = string.Empty;
    public string Apellidos { get; set; } = string.Empty;
}