namespace CapaApplication.DTOs;

public class DtoCliente
{
    public int IdCliente { get; set; }
    public string NroCi { get; set; } = string.Empty;
    public string Nombres { get; set; } = string.Empty;
    public string Apellidos { get; set; } = string.Empty;
    public string Celular { get; set; } = string.Empty;
    public string Direccion { get; set; } = string.Empty;
    public bool Activo { get; set; } = true;
    public string FechaCreacionLocal { get; set; } = string.Empty;

    public string NombreCompleto => $"{Nombres} {Apellidos}".Trim();
}

public class DtoGuardarCliente
{
    public int IdCliente { get; set; } = 0;
    public string NroCi { get; set; } = string.Empty;
    public string Nombres { get; set; } = string.Empty;
    public string Apellidos { get; set; } = string.Empty;
    public string? Celular { get; set; }
    public string? Direccion { get; set; }
    public bool Activo { get; set; } = true;
}
