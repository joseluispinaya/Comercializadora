namespace CapaApplication.DTOs;

public class DtoPrestamo
{
    public int IdPrestamo { get; set; }
    public string CodigoPrestamo { get; set; } = string.Empty;
    public int IdCliente { get; set; }
    public string ClienteCi { get; set; } = string.Empty;
    public string ClienteNombres { get; set; } = string.Empty;
    public string ClienteApellidos { get; set; } = string.Empty;
    public string ClienteNombre { get; set; } = string.Empty;
    public string ClienteCelular { get; set; } = string.Empty;
    public string ClienteDireccion { get; set; } = string.Empty;
    public int IdUsuario { get; set; }
    public string Usuario { get; set; } = string.Empty;
    public decimal MontoCapital { get; set; }
    public decimal MontoInteres { get; set; }
    public decimal MontoTotal { get; set; }
    public decimal TotalAbonado { get; set; }
    public decimal SaldoPendiente { get; set; }
    public string Garantia { get; set; } = string.Empty;
    public string FechaPrestamoLocal { get; set; } = string.Empty;
    public string FechaCancelacionStr { get; set; } = string.Empty;
    public string FechaCancelacionRealLocal { get; set; } = string.Empty;
    public int IdEstadoPago { get; set; }
    public string EstadoPago { get; set; } = string.Empty;
    public bool EstaVencido { get; set; }
    public string Observacion { get; set; } = string.Empty;
    public bool Activo { get; set; } = true;
}

public class DtoPagoPrestamo
{
    public int IdPagoPrestamo { get; set; }
    public int IdPrestamo { get; set; }
    public int IdUsuario { get; set; }
    public string Usuario { get; set; } = string.Empty;
    public decimal MontoPagado { get; set; }
    public string TipoPago { get; set; } = string.Empty;
    public string FechaPagoLocal { get; set; } = string.Empty;
    public string Observacion { get; set; } = string.Empty;
    public bool Activo { get; set; } = true;
}

public class DtoPrestamoCompleto
{
    public DtoPrestamo Cabecera { get; set; } = new();
    public List<DtoPagoPrestamo> Pagos { get; set; } = [];
}

public class DtoResumenPrestamosCliente
{
    public int IdCliente { get; set; }
    public string NroCi { get; set; } = string.Empty;
    public string ClienteNombreCompleto { get; set; } = string.Empty;
    public string Celular { get; set; } = string.Empty;
    public string Direccion { get; set; } = string.Empty;
    public int CantidadPrestamos { get; set; }
    public int PrestamosActivos { get; set; }
    public int PrestamosPagados { get; set; }
    public decimal TotalCapitalPrestado { get; set; }
    public decimal TotalInteresAcordado { get; set; }
    public decimal TotalGeneral { get; set; }
    public decimal TotalAbonado { get; set; }
    public decimal SaldoPendienteTotal { get; set; }
}

public class DtoPrestamoHistorialItem
{
    public int IdPrestamo { get; set; }
    public string CodigoPrestamo { get; set; } = string.Empty;
    public decimal MontoCapital { get; set; }
    public decimal MontoInteres { get; set; }
    public decimal MontoTotal { get; set; }
    public decimal TotalAbonado { get; set; }
    public decimal SaldoPendiente { get; set; }
    public string Garantia { get; set; } = string.Empty;
    public string FechaPrestamoLocal { get; set; } = string.Empty;
    public string FechaCancelacionStr { get; set; } = string.Empty;
    public string FechaCancelacionRealLocal { get; set; } = string.Empty;
    public int IdEstadoPago { get; set; }
    public string EstadoPago { get; set; } = string.Empty;
    public bool EstaVencido { get; set; }
    public int CantidadPagos { get; set; }
}

public class DtoHistorialPrestamosCliente
{
    public DtoResumenPrestamosCliente Resumen { get; set; } = new();
    public List<DtoPrestamoHistorialItem> Prestamos { get; set; } = [];
}

public class DtoRegistrarPrestamo
{
    public int IdCliente { get; set; }
    public decimal MontoCapital { get; set; }
    public decimal MontoInteres { get; set; } = 0;
    public string FechaCancelacionStr { get; set; } = string.Empty; // dd/MM/yyyy
    public string? Garantia { get; set; }
    public string? Observacion { get; set; }
}

public class DtoPrestamoRegistrado
{
    public int IdPrestamo { get; set; }
    public string CodigoPrestamo { get; set; } = string.Empty;
}

public class DtoFiltroPrestamosRequest
{
    public string? FechaInicioStr { get; set; }
    public string? FechaFinStr { get; set; }
    public int IdCliente { get; set; } = 0;
    public int IdEstadoPago { get; set; } = 0; // 0=Todos, 1=Pendiente, 2=Parcial, 3=Pagado
    public bool SoloDeudores { get; set; } = false;
    public string? Buscar { get; set; }
    public bool SoloActivos { get; set; } = true;
}

public class DtoRegistrarPagoPrestamo
{
    public int IdPrestamo { get; set; }
    public decimal MontoPagado { get; set; }
    public string TipoPago { get; set; } = "Efectivo";
    public string? Observacion { get; set; }
}

public class DtoPagoPrestamoRegistrado
{
    public int IdPagoPrestamo { get; set; }
    public decimal SaldoRestante { get; set; }
}

public class DtoAnularPrestamo
{
    public int IdPrestamo { get; set; }
    public string Motivo { get; set; } = string.Empty;
}

public class DtoAnularPagoPrestamo
{
    public int IdPagoPrestamo { get; set; }
    public string Motivo { get; set; } = string.Empty;
}
