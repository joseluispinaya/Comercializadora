namespace CapaApplication.DTOs;

public class DtoConfiguracion
{
    public int IdConfiguracion { get; set; }
    public string NombreComercial { get; set; } = string.Empty;
    public string Propietario { get; set; } = string.Empty;
    public string Nit { get; set; } = string.Empty;
    public string Telefono { get; set; } = string.Empty;
    public string Direccion { get; set; } = string.Empty;
    public string Ciudad { get; set; } = string.Empty;
    public string MonedaNombre { get; set; } = string.Empty;
    public string MonedaSimbolo { get; set; } = string.Empty;
    public string LogoUrl { get; set; } = string.Empty;
    public int IdUsuarioActualizacion { get; set; }
    public string UsuarioActualizacion { get; set; } = string.Empty;
    public string FechaActualizacionLocal { get; set; } = string.Empty;

    public string LogoMostrar => string.IsNullOrWhiteSpace(LogoUrl)
        ? "/imagenLogo/no-image.png"
        : LogoUrl;
}

public class DtoGuardarConfiguracion
{
    public string NombreComercial { get; set; } = string.Empty;
    public string? Propietario { get; set; }
    public string? Nit { get; set; }
    public string? Telefono { get; set; }
    public string? Direccion { get; set; }
    public string Ciudad { get; set; } = "Riberalta - Beni";
    public string MonedaNombre { get; set; } = "Bolivianos";
    public string MonedaSimbolo { get; set; } = "Bs";
    public string? LogoUrl { get; set; }
}
