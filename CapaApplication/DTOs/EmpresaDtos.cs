namespace CapaApplication.DTOs;

public class DtoEmpresa
{
    public int IdEmpresa { get; set; }
    public string RazonSocial { get; set; } = string.Empty;
    public string Nit { get; set; } = string.Empty;
    public string ContactoNombre { get; set; } = string.Empty;
    public string Telefono { get; set; } = string.Empty;
    public string Direccion { get; set; } = string.Empty;
    public bool Activo { get; set; } = true;
    public string FechaCreacionLocal { get; set; } = string.Empty;
}

public class DtoGuardarEmpresa
{
    public int IdEmpresa { get; set; } = 0;
    public string RazonSocial { get; set; } = string.Empty;
    public string? Nit { get; set; }
    public string? ContactoNombre { get; set; }
    public string? Telefono { get; set; }
    public string? Direccion { get; set; }
    public bool Activo { get; set; } = true;
}
