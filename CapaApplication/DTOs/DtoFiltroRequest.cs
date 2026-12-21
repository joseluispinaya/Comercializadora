namespace CapaApplication.DTOs;

public class DtoFiltroRequest
{
    public string? FechaInicioStr { get; set; }
    public string? FechaFinStr { get; set; }
    public int IdUsuario { get; set; } = 0;
}
