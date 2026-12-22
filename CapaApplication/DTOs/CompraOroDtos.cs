namespace CapaApplication.DTOs;

public class DtoCompraOro
{
    public int IdCompra { get; set; }
    public string CodigoCompra { get; set; } = string.Empty;
    public int IdCliente { get; set; }
    public string ClienteCi { get; set; } = string.Empty;
    public string ClienteNombre { get; set; } = string.Empty;
    public string ClienteCelular { get; set; } = string.Empty;
    public string ClienteDireccion { get; set; } = string.Empty;
    public int IdUsuario { get; set; }
    public string Usuario { get; set; } = string.Empty;
    public decimal CantidadGramos { get; set; }
    public decimal PrecioGramo { get; set; }
    public decimal TotalBs { get; set; }
    public string TipoPago { get; set; } = string.Empty;
    public string Observacion { get; set; } = string.Empty;
    public string FechaCompraLocal { get; set; } = string.Empty;
    public bool Activo { get; set; } = true;
}

public class DtoRegistrarCompraOro
{
    public int IdCliente { get; set; }
    public decimal CantidadGramos { get; set; }
    public decimal PrecioGramo { get; set; }
    public decimal? TotalBs { get; set; }
    public string TipoPago { get; set; } = "Efectivo";
    public string? Observacion { get; set; }
}

public class DtoCompraRegistrada
{
    public int IdCompra { get; set; }
    public string CodigoCompra { get; set; } = string.Empty;
}

public class DtoFiltroComprasRequest
{
    public string? FechaInicioStr { get; set; }
    public string? FechaFinStr { get; set; }
    public int IdCliente { get; set; } = 0;
    public string? TipoPago { get; set; }
    public string? Buscar { get; set; }
    public bool SoloActivos { get; set; } = true;
}

public class DtoAnularCompraOro
{
    public int IdCompra { get; set; }
    public string Motivo { get; set; } = string.Empty;
}
