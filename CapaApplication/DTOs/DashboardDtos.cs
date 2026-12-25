namespace CapaApplication.DTOs;

public class DtoDashboardKpis
{
    // Stock informativo de oro y precio vigente
    public decimal TotalGramosComprados { get; set; }
    public decimal TotalGramosVendidos { get; set; }
    public decimal StockDisponibleGramos { get; set; }
    public decimal PrecioOroVigente { get; set; }

    // Compras de hoy
    public int ComprasHoyCantidad { get; set; }
    public decimal ComprasHoyGramos { get; set; }
    public decimal ComprasHoyTotalBs { get; set; }

    // Cartera activa de préstamos
    public int PrestamosActivosCantidad { get; set; }
    public int PrestamosVencidosCantidad { get; set; }
    public decimal PrestamosSaldoPorCobrar { get; set; }

    // Actividad de préstamos hoy
    public int PrestamosHoyCantidad { get; set; }
    public decimal PrestamosHoyCapitalBs { get; set; }
    public decimal AbonosPrestamoHoyBs { get; set; }

    // Cartera y actividad de ventas de oro
    public int VentasPorCobrarCantidad { get; set; }
    public decimal VentasSaldoPorCobrar { get; set; }
    public decimal VentasHoyGramos { get; set; }
    public decimal VentasHoyTotalBs { get; set; }
    public decimal CobrosVentaHoyBs { get; set; }

    // Indicadores derivados
    public decimal ValorEstimadoStockBs => Math.Round(StockDisponibleGramos * PrecioOroVigente, 2);
    public decimal IngresosHoyBs => Math.Round(AbonosPrestamoHoyBs + CobrosVentaHoyBs, 2);
    public decimal EgresosHoyBs => Math.Round(ComprasHoyTotalBs + PrestamosHoyCapitalBs, 2);
    public decimal BalanceNetoHoyBs => Math.Round(IngresosHoyBs - EgresosHoyBs, 2);
    public decimal TotalPorCobrarGeneralBs => Math.Round(PrestamosSaldoPorCobrar + VentasSaldoPorCobrar, 2);
}

public class DtoDashboardSerieDia
{
    public string FechaEtiqueta { get; set; } = string.Empty;
    public string FechaIso { get; set; } = string.Empty;
    public decimal ComprasGramos { get; set; }
    public decimal ComprasBs { get; set; }
    public decimal PrestamosCapitalBs { get; set; }
    public decimal PrestamosTotalBs { get; set; }
    public decimal AbonosPrestamosBs { get; set; }
    public decimal VentasGramos { get; set; }
    public decimal VentasBs { get; set; }
}

public class DtoDashboardPrestamoAlerta
{
    public int IdPrestamo { get; set; }
    public string CodigoPrestamo { get; set; } = string.Empty;
    public string ClienteNombre { get; set; } = string.Empty;
    public string ClienteCi { get; set; } = string.Empty;
    public string ClienteCelular { get; set; } = string.Empty;
    public string FechaCancelacionStr { get; set; } = string.Empty;
    public int DiasRestantes { get; set; }
    public decimal SaldoPendiente { get; set; }
    public string EstadoPago { get; set; } = string.Empty;
}

public class DtoDashboardVentaPendiente
{
    public int IdVenta { get; set; }
    public string CodigoVenta { get; set; } = string.Empty;
    public string EmpresaNombre { get; set; } = string.Empty;
    public string EmpresaNit { get; set; } = string.Empty;
    public string FechaVentaStr { get; set; } = string.Empty;
    public decimal CantidadGramos { get; set; }
    public decimal TotalBs { get; set; }
    public decimal SaldoPendiente { get; set; }
    public string EstadoPago { get; set; } = string.Empty;
}

public class DtoDashboardResumen
{
    public DtoDashboardKpis Kpis { get; set; } = new();
    public List<DtoDashboardSerieDia> SerieUltimos7Dias { get; set; } = [];
    public List<DtoDashboardPrestamoAlerta> PrestamosAlerta { get; set; } = [];
    public List<DtoDashboardVentaPendiente> VentasPendientes { get; set; } = [];
}
