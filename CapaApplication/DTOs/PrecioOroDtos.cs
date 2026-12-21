namespace CapaApplication.DTOs;

public class DtoPrecioOro
{
    public int IdPrecio { get; set; }
    public decimal PrecioCompraGramo { get; set; }
    public decimal? PrecioReferenciaBolsa { get; set; }
    public string Observacion { get; set; } = string.Empty;
    public int IdUsuario { get; set; }
    public string Usuario { get; set; } = string.Empty;
    public string FechaRegistroLocal { get; set; } = string.Empty;
    public bool Activo { get; set; } = true;
}

public class DtoRegistrarPrecioOro
{
    public decimal PrecioCompraGramo { get; set; }
    public decimal? PrecioReferenciaBolsa { get; set; }
    public string? Observacion { get; set; }
}

public class DtoFiltroFechasRequest
{
    public string? FechaInicioStr { get; set; }
    public string? FechaFinStr { get; set; }
}
