using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using CapaInfrastructure.DataBase;
using Microsoft.Data.SqlClient;
using System.Data;
using System.Diagnostics;

namespace CapaInfrastructure.Repositories;

public class DashboardRepository(DbConnectionFactory connectionFactory) : IDashboardRepository
{
    public async Task<Respuesta<DtoDashboardResumen>> ObtenerResumenAsync()
    {
        var resumen = new DtoDashboardResumen();

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ObtenerResumenDashboard", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            // RESULTADO 1: KPIs generales y movimientos de hoy
            if (await reader.ReadAsync())
            {
                resumen.Kpis = new DtoDashboardKpis
                {
                    TotalGramosComprados = Convert.ToDecimal(reader["TotalGramosComprados"]),
                    TotalGramosVendidos = Convert.ToDecimal(reader["TotalGramosVendidos"]),
                    StockDisponibleGramos = Convert.ToDecimal(reader["StockDisponibleGramos"]),
                    PrecioOroVigente = Convert.ToDecimal(reader["PrecioOroVigente"]),
                    ComprasHoyCantidad = Convert.ToInt32(reader["ComprasHoyCantidad"]),
                    ComprasHoyGramos = Convert.ToDecimal(reader["ComprasHoyGramos"]),
                    ComprasHoyTotalBs = Convert.ToDecimal(reader["ComprasHoyTotalBs"]),
                    PrestamosActivosCantidad = Convert.ToInt32(reader["PrestamosActivosCantidad"]),
                    PrestamosVencidosCantidad = Convert.ToInt32(reader["PrestamosVencidosCantidad"]),
                    PrestamosSaldoPorCobrar = Convert.ToDecimal(reader["PrestamosSaldoPorCobrar"]),
                    PrestamosHoyCantidad = Convert.ToInt32(reader["PrestamosHoyCantidad"]),
                    PrestamosHoyCapitalBs = Convert.ToDecimal(reader["PrestamosHoyCapitalBs"]),
                    AbonosPrestamoHoyBs = Convert.ToDecimal(reader["AbonosPrestamoHoyBs"]),
                    VentasPorCobrarCantidad = Convert.ToInt32(reader["VentasPorCobrarCantidad"]),
                    VentasSaldoPorCobrar = Convert.ToDecimal(reader["VentasSaldoPorCobrar"]),
                    VentasHoyGramos = Convert.ToDecimal(reader["VentasHoyGramos"]),
                    VentasHoyTotalBs = Convert.ToDecimal(reader["VentasHoyTotalBs"]),
                    CobrosVentaHoyBs = Convert.ToDecimal(reader["CobrosVentaHoyBs"])
                };
            }

            // RESULTADO 2: Serie diaria de los últimos 7 días (Chart.js)
            if (await reader.NextResultAsync())
            {
                while (await reader.ReadAsync())
                {
                    resumen.SerieUltimos7Dias.Add(new DtoDashboardSerieDia
                    {
                        FechaEtiqueta = reader["FechaEtiqueta"]?.ToString() ?? string.Empty,
                        FechaIso = reader["FechaIso"]?.ToString() ?? string.Empty,
                        ComprasGramos = Convert.ToDecimal(reader["ComprasGramos"]),
                        ComprasBs = Convert.ToDecimal(reader["ComprasBs"]),
                        PrestamosCapitalBs = Convert.ToDecimal(reader["PrestamosCapitalBs"]),
                        PrestamosTotalBs = Convert.ToDecimal(reader["PrestamosTotalBs"]),
                        AbonosPrestamosBs = Convert.ToDecimal(reader["AbonosPrestamosBs"]),
                        VentasGramos = Convert.ToDecimal(reader["VentasGramos"]),
                        VentasBs = Convert.ToDecimal(reader["VentasBs"])
                    });
                }
            }

            // RESULTADO 3: Top 6 préstamos vencidos o próximos a vencer
            if (await reader.NextResultAsync())
            {
                while (await reader.ReadAsync())
                {
                    resumen.PrestamosAlerta.Add(new DtoDashboardPrestamoAlerta
                    {
                        IdPrestamo = Convert.ToInt32(reader["IdPrestamo"]),
                        CodigoPrestamo = reader["CodigoPrestamo"]?.ToString() ?? string.Empty,
                        ClienteNombre = reader["ClienteNombre"]?.ToString() ?? string.Empty,
                        ClienteCi = reader["ClienteCi"]?.ToString() ?? string.Empty,
                        ClienteCelular = reader["ClienteCelular"]?.ToString() ?? string.Empty,
                        FechaCancelacionStr = reader["FechaCancelacionStr"]?.ToString() ?? string.Empty,
                        DiasRestantes = Convert.ToInt32(reader["DiasRestantes"]),
                        SaldoPendiente = Convert.ToDecimal(reader["SaldoPendiente"]),
                        EstadoPago = reader["EstadoPago"]?.ToString() ?? string.Empty
                    });
                }
            }

            // RESULTADO 4: Top 6 ventas pendientes de cobro a empresas
            if (await reader.NextResultAsync())
            {
                while (await reader.ReadAsync())
                {
                    resumen.VentasPendientes.Add(new DtoDashboardVentaPendiente
                    {
                        IdVenta = Convert.ToInt32(reader["IdVenta"]),
                        CodigoVenta = reader["CodigoVenta"]?.ToString() ?? string.Empty,
                        EmpresaNombre = reader["EmpresaNombre"]?.ToString() ?? string.Empty,
                        EmpresaNit = reader["EmpresaNit"]?.ToString() ?? string.Empty,
                        FechaVentaStr = reader["FechaVentaStr"]?.ToString() ?? string.Empty,
                        CantidadGramos = Convert.ToDecimal(reader["CantidadGramos"]),
                        TotalBs = Convert.ToDecimal(reader["TotalBs"]),
                        SaldoPendiente = Convert.ToDecimal(reader["SaldoPendiente"]),
                        EstadoPago = reader["EstadoPago"]?.ToString() ?? string.Empty
                    });
                }
            }

            return Respuesta<DtoDashboardResumen>.Ok(resumen, "Resumen del dashboard obtenido correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en DashboardRepository.ObtenerResumenAsync: {ex.Message}");
            return Respuesta<DtoDashboardResumen>.Fail("No fue posible cargar la información del dashboard.", "error");
        }
    }
}
