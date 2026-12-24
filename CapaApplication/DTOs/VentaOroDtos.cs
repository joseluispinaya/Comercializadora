namespace CapaApplication.DTOs;

public class DtoVentaOro
{
    public int IdVenta { get; set; }
    public string CodigoVenta { get; set; } = string.Empty;
    public int IdEmpresa { get; set; }
    public string EmpresaNombre { get; set; } = string.Empty;
    public string EmpresaNit { get; set; } = string.Empty;
    public string EmpresaContacto { get; set; } = string.Empty;
    public string EmpresaTelefono { get; set; } = string.Empty;
    public string EmpresaDireccion { get; set; } = string.Empty;
    public int IdUsuario { get; set; }
    public string Usuario { get; set; } = string.Empty;
    public decimal CantidadGramos { get; set; }
    public decimal PrecioGramo { get; set; }
    public decimal TotalBs { get; set; }
    public decimal TotalPagado { get; set; }
    public decimal SaldoPendiente { get; set; }
    public int IdEstadoPago { get; set; }
    public string EstadoPago { get; set; } = string.Empty;
    public string FechaVentaLocal { get; set; } = string.Empty;
    public string FechaCancelacionRealLocal { get; set; } = string.Empty;
    public string Observacion { get; set; } = string.Empty;
    public bool Activo { get; set; } = true;
}

public class DtoPagoVenta
{
    public int IdPagoVenta { get; set; }
    public int IdVenta { get; set; }
    public int IdUsuario { get; set; }
    public string Usuario { get; set; } = string.Empty;
    public decimal MontoPagado { get; set; }
    public string TipoPago { get; set; } = string.Empty;
    public string FechaPagoLocal { get; set; } = string.Empty;
    public string Observacion { get; set; } = string.Empty;
    public bool Activo { get; set; } = true;
}

public class DtoVentaCompleta
{
    public DtoVentaOro Cabecera { get; set; } = new();
    public List<DtoPagoVenta> Pagos { get; set; } = [];
}

public class DtoRegistrarVentaOro
{
    public int IdEmpresa { get; set; }
    public decimal CantidadGramos { get; set; }
    public decimal PrecioGramo { get; set; }
    public decimal? TotalBs { get; set; }
    public decimal PagoInicial { get; set; } = 0;
    public string TipoPagoInicial { get; set; } = "Efectivo";
    public string? Observacion { get; set; }
}

public class DtoVentaRegistrada
{
    public int IdVenta { get; set; }
    public string CodigoVenta { get; set; } = string.Empty;
}

public class DtoFiltroVentasRequest
{
    public string? FechaInicioStr { get; set; }
    public string? FechaFinStr { get; set; }
    public int IdEmpresa { get; set; } = 0;
    public int IdEstadoPago { get; set; } = 0; // 0=Todos, 1=Pendiente, 2=Parcial, 3=Pagado
    public string? Buscar { get; set; }
    public bool SoloActivos { get; set; } = true;
}

public class DtoRegistrarPagoVenta
{
    public int IdVenta { get; set; }
    public decimal MontoPagado { get; set; }
    public string TipoPago { get; set; } = "Efectivo";
    public string? Observacion { get; set; }
}

public class DtoPagoVentaRegistrado
{
    public int IdPagoVenta { get; set; }
    public decimal SaldoRestante { get; set; }
}

public class DtoAnularVentaOro
{
    public int IdVenta { get; set; }
    public string Motivo { get; set; } = string.Empty;
}

public class DtoAnularPagoVenta
{
    public int IdPagoVenta { get; set; }
    public string Motivo { get; set; } = string.Empty;
}
