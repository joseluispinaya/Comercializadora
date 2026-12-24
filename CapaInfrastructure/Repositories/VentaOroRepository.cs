using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using CapaInfrastructure.DataBase;
using Microsoft.Data.SqlClient;
using System.Data;
using System.Diagnostics;
using System.Globalization;

namespace CapaInfrastructure.Repositories;

public class VentaOroRepository(DbConnectionFactory connectionFactory) : IVentaOroRepository
{
    public async Task<Respuesta<DtoVentaRegistrada>> RegistrarVentaAsync(DtoRegistrarVentaOro venta, int idUsuario)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_RegistrarVentaOro", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdEmpresa", SqlDbType.Int).Value = venta.IdEmpresa;
            cmd.Parameters.Add("@IdUsuario", SqlDbType.Int).Value = idUsuario;

            cmd.Parameters.Add(new SqlParameter("@CantidadGramos", SqlDbType.Decimal)
            {
                Precision = 12,
                Scale = 3,
                Value = venta.CantidadGramos
            });

            cmd.Parameters.Add(new SqlParameter("@PrecioGramo", SqlDbType.Decimal)
            {
                Precision = 14,
                Scale = 2,
                Value = venta.PrecioGramo
            });

            cmd.Parameters.Add(new SqlParameter("@TotalBs", SqlDbType.Decimal)
            {
                Precision = 14,
                Scale = 2,
                Value = venta.TotalBs.HasValue ? (object)venta.TotalBs.Value : DBNull.Value
            });

            cmd.Parameters.Add(new SqlParameter("@PagoInicial", SqlDbType.Decimal)
            {
                Precision = 14,
                Scale = 2,
                Value = venta.PagoInicial
            });

            cmd.Parameters.Add("@TipoPagoInicial", SqlDbType.NVarChar, 20).Value = venta.TipoPagoInicial;
            cmd.Parameters.Add("@Observacion", SqlDbType.NVarChar, 300).Value = (object?)venta.Observacion ?? DBNull.Value;

            var pIdGenerada = new SqlParameter("@IdVentaGenerada", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };
            var pCodigoGenerado = new SqlParameter("@CodigoGenerado", SqlDbType.NVarChar, 25)
            {
                Direction = ParameterDirection.Output
            };
            var pResultado = new SqlParameter("@Resultado", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };

            cmd.Parameters.Add(pIdGenerada);
            cmd.Parameters.Add(pCodigoGenerado);
            cmd.Parameters.Add(pResultado);

            await con.OpenAsync();
            await cmd.ExecuteNonQueryAsync();

            int resultado = pResultado.Value != DBNull.Value ? Convert.ToInt32(pResultado.Value) : 0;
            int idGenerada = pIdGenerada.Value != DBNull.Value ? Convert.ToInt32(pIdGenerada.Value) : 0;
            string codigo = pCodigoGenerado.Value != DBNull.Value ? pCodigoGenerado.Value.ToString() ?? string.Empty : string.Empty;

            return resultado switch
            {
                1 => Respuesta<DtoVentaRegistrada>.Ok(
                    new DtoVentaRegistrada { IdVenta = idGenerada, CodigoVenta = codigo },
                    $"Venta {codigo} registrada correctamente."),
                2 => Respuesta<DtoVentaRegistrada>.Fail(
                    "La cantidad en gramos, el precio, el total o el medio de pago no son válidos.", "warning"),
                3 => Respuesta<DtoVentaRegistrada>.Fail(
                    "La empresa seleccionada no existe o se encuentra inactiva.", "warning"),
                4 => Respuesta<DtoVentaRegistrada>.Fail(
                    "El pago inicial es negativo o supera el total de la venta.", "warning"),
                _ => Respuesta<DtoVentaRegistrada>.Fail(
                    "No fue posible registrar la venta de oro.", "error")
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en VentaOroRepository.RegistrarVentaAsync: {ex.Message}");
            return Respuesta<DtoVentaRegistrada>.Fail("Ocurrió un error interno al registrar la venta.", "error");
        }
    }

    public async Task<Respuesta<List<DtoVentaOro>>> ListarVentasAsync(
        DateTime? fechaInicio,
        DateTime? fechaFin,
        int idEmpresa,
        int idEstadoPago,
        string? buscar,
        bool soloActivos)
    {
        var lista = new List<DtoVentaOro>();

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ListarVentasOro", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@FechaInicio", SqlDbType.Date).Value =
                fechaInicio.HasValue ? (object)fechaInicio.Value.Date : DBNull.Value;
            cmd.Parameters.Add("@FechaFin", SqlDbType.Date).Value =
                fechaFin.HasValue ? (object)fechaFin.Value.Date : DBNull.Value;
            cmd.Parameters.Add("@IdEmpresa", SqlDbType.Int).Value = idEmpresa;
            cmd.Parameters.Add("@IdEstadoPago", SqlDbType.Int).Value = idEstadoPago;
            cmd.Parameters.Add("@Buscar", SqlDbType.NVarChar, 100).Value = (object?)buscar ?? DBNull.Value;
            cmd.Parameters.Add("@SoloActivos", SqlDbType.Bit).Value = soloActivos;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                lista.Add(new DtoVentaOro
                {
                    IdVenta = Convert.ToInt32(reader["IdVenta"]),
                    CodigoVenta = reader["CodigoVenta"]?.ToString() ?? string.Empty,
                    IdEmpresa = Convert.ToInt32(reader["IdEmpresa"]),
                    EmpresaNombre = reader["EmpresaNombre"]?.ToString() ?? string.Empty,
                    EmpresaNit = reader["EmpresaNit"]?.ToString() ?? string.Empty,
                    IdUsuario = Convert.ToInt32(reader["IdUsuario"]),
                    Usuario = reader["Usuario"]?.ToString() ?? string.Empty,
                    CantidadGramos = Convert.ToDecimal(reader["CantidadGramos"]),
                    PrecioGramo = Convert.ToDecimal(reader["PrecioGramo"]),
                    TotalBs = Convert.ToDecimal(reader["TotalBs"]),
                    TotalPagado = Convert.ToDecimal(reader["TotalPagado"]),
                    SaldoPendiente = Convert.ToDecimal(reader["SaldoPendiente"]),
                    IdEstadoPago = Convert.ToInt32(reader["IdEstadoPago"]),
                    EstadoPago = reader["EstadoPago"]?.ToString() ?? string.Empty,
                    FechaVentaLocal = reader["FechaVentaLocal"]?.ToString() ?? string.Empty,
                    FechaCancelacionRealLocal = reader["FechaCancelacionRealLocal"]?.ToString() ?? string.Empty,
                    Observacion = reader["Observacion"]?.ToString() ?? string.Empty,
                    Activo = Convert.ToBoolean(reader["Activo"])
                });
            }

            return Respuesta<List<DtoVentaOro>>.Ok(lista, "Ventas listadas correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en VentaOroRepository.ListarVentasAsync: {ex.Message}");
            return Respuesta<List<DtoVentaOro>>.Fail("No fue posible listar las ventas de oro.", "error", []);
        }
    }

    public async Task<Respuesta<DtoVentaCompleta>> ObtenerVentaCompletaAsync(int idVenta)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ObtenerVentaCompleta", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdVenta", SqlDbType.Int).Value = idVenta;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            // RESULTADO 1: Cabecera de la venta y datos de la empresa
            if (!await reader.ReadAsync())
                return Respuesta<DtoVentaCompleta>.Fail("No se encontró la venta solicitada.", "warning");

            var completa = new DtoVentaCompleta
            {
                Cabecera = new DtoVentaOro
                {
                    IdVenta = Convert.ToInt32(reader["IdVenta"]),
                    CodigoVenta = reader["CodigoVenta"]?.ToString() ?? string.Empty,
                    IdEmpresa = Convert.ToInt32(reader["IdEmpresa"]),
                    EmpresaNombre = reader["EmpresaNombre"]?.ToString() ?? string.Empty,
                    EmpresaNit = reader["EmpresaNit"]?.ToString() ?? string.Empty,
                    EmpresaContacto = reader["EmpresaContacto"]?.ToString() ?? string.Empty,
                    EmpresaTelefono = reader["EmpresaTelefono"]?.ToString() ?? string.Empty,
                    EmpresaDireccion = reader["EmpresaDireccion"]?.ToString() ?? string.Empty,
                    IdUsuario = Convert.ToInt32(reader["IdUsuario"]),
                    Usuario = reader["Usuario"]?.ToString() ?? string.Empty,
                    CantidadGramos = Convert.ToDecimal(reader["CantidadGramos"]),
                    PrecioGramo = Convert.ToDecimal(reader["PrecioGramo"]),
                    TotalBs = Convert.ToDecimal(reader["TotalBs"]),
                    TotalPagado = Convert.ToDecimal(reader["TotalPagado"]),
                    SaldoPendiente = Convert.ToDecimal(reader["SaldoPendiente"]),
                    IdEstadoPago = Convert.ToInt32(reader["IdEstadoPago"]),
                    EstadoPago = reader["EstadoPago"]?.ToString() ?? string.Empty,
                    FechaVentaLocal = reader["FechaVentaLocal"]?.ToString() ?? string.Empty,
                    FechaCancelacionRealLocal = reader["FechaCancelacionRealLocal"]?.ToString() ?? string.Empty,
                    Observacion = reader["Observacion"]?.ToString() ?? string.Empty,
                    Activo = Convert.ToBoolean(reader["Activo"])
                }
            };

            // RESULTADO 2: Historial de pagos recibidos de la empresa
            if (await reader.NextResultAsync())
            {
                while (await reader.ReadAsync())
                {
                    completa.Pagos.Add(new DtoPagoVenta
                    {
                        IdPagoVenta = Convert.ToInt32(reader["IdPagoVenta"]),
                        IdVenta = Convert.ToInt32(reader["IdVenta"]),
                        IdUsuario = Convert.ToInt32(reader["IdUsuario"]),
                        Usuario = reader["Usuario"]?.ToString() ?? string.Empty,
                        MontoPagado = Convert.ToDecimal(reader["MontoPagado"]),
                        TipoPago = reader["TipoPago"]?.ToString() ?? string.Empty,
                        FechaPagoLocal = reader["FechaPagoLocal"]?.ToString() ?? string.Empty,
                        Observacion = reader["Observacion"]?.ToString() ?? string.Empty,
                        Activo = Convert.ToBoolean(reader["Activo"])
                    });
                }
            }

            return Respuesta<DtoVentaCompleta>.Ok(completa, "Detalle de la venta obtenido correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en VentaOroRepository.ObtenerVentaCompletaAsync: {ex.Message}");
            return Respuesta<DtoVentaCompleta>.Fail("No fue posible obtener el detalle de la venta.", "error");
        }
    }

    public async Task<Respuesta<DtoPagoVentaRegistrado>> RegistrarPagoAsync(DtoRegistrarPagoVenta pago, int idUsuario)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_RegistrarPagoVenta", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdVenta", SqlDbType.Int).Value = pago.IdVenta;
            cmd.Parameters.Add("@IdUsuario", SqlDbType.Int).Value = idUsuario;

            cmd.Parameters.Add(new SqlParameter("@MontoPagado", SqlDbType.Decimal)
            {
                Precision = 14,
                Scale = 2,
                Value = pago.MontoPagado
            });

            cmd.Parameters.Add("@TipoPago", SqlDbType.NVarChar, 20).Value = pago.TipoPago;
            cmd.Parameters.Add("@Observacion", SqlDbType.NVarChar, 250).Value = (object?)pago.Observacion ?? DBNull.Value;

            var pIdPago = new SqlParameter("@IdPagoGenerado", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };
            var pSaldoRestante = new SqlParameter("@SaldoRestante", SqlDbType.Decimal)
            {
                Precision = 14,
                Scale = 2,
                Direction = ParameterDirection.Output
            };
            var pResultado = new SqlParameter("@Resultado", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };

            cmd.Parameters.Add(pIdPago);
            cmd.Parameters.Add(pSaldoRestante);
            cmd.Parameters.Add(pResultado);

            await con.OpenAsync();
            await cmd.ExecuteNonQueryAsync();

            int resultado = pResultado.Value != DBNull.Value ? Convert.ToInt32(pResultado.Value) : 0;
            int idPago = pIdPago.Value != DBNull.Value ? Convert.ToInt32(pIdPago.Value) : 0;
            decimal saldoRestante = pSaldoRestante.Value != DBNull.Value ? Convert.ToDecimal(pSaldoRestante.Value) : 0m;

            return resultado switch
            {
                1 => Respuesta<DtoPagoVentaRegistrado>.Ok(
                    new DtoPagoVentaRegistrado { IdPagoVenta = idPago, SaldoRestante = saldoRestante },
                    saldoRestante == 0
                        ? "Pago registrado. ¡La venta quedó completamente cancelada!"
                        : $"Pago registrado correctamente. Saldo pendiente: Bs {saldoRestante.ToString("N2", CultureInfo.InvariantCulture)}."),
                2 => Respuesta<DtoPagoVentaRegistrado>.Fail(
                    "El monto pagado o el tipo de pago no son válidos.", "warning"),
                3 => Respuesta<DtoPagoVentaRegistrado>.Fail(
                    "La venta no existe, está anulada o ya fue pagada en su totalidad.", "warning"),
                4 => Respuesta<DtoPagoVentaRegistrado>.Fail(
                    $"El monto supera el saldo pendiente actual (Bs {saldoRestante.ToString("N2", CultureInfo.InvariantCulture)}).", "warning"),
                _ => Respuesta<DtoPagoVentaRegistrado>.Fail(
                    "No fue posible registrar el pago de la venta.", "error")
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en VentaOroRepository.RegistrarPagoAsync: {ex.Message}");
            return Respuesta<DtoPagoVentaRegistrado>.Fail("Ocurrió un error interno al registrar el pago.", "error");
        }
    }

    public async Task<Respuesta<bool>> AnularPagoAsync(int idPagoVenta, string motivo)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_AnularPagoVenta", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdPagoVenta", SqlDbType.Int).Value = idPagoVenta;
            cmd.Parameters.Add("@Motivo", SqlDbType.NVarChar, 200).Value = motivo;

            var pResultado = new SqlParameter("@Resultado", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };
            cmd.Parameters.Add(pResultado);

            await con.OpenAsync();
            await cmd.ExecuteNonQueryAsync();

            int resultado = pResultado.Value != DBNull.Value ? Convert.ToInt32(pResultado.Value) : 0;

            return resultado switch
            {
                1 => Respuesta<bool>.Ok(true, "Pago anulado y saldo de la venta recalculado correctamente."),
                2 => Respuesta<bool>.Fail("Debe ingresar el motivo de anulación.", "warning", false),
                3 => Respuesta<bool>.Fail("El pago no existe o ya se encuentra anulado.", "warning", false),
                _ => Respuesta<bool>.Fail("No fue posible anular el pago de la venta.", "error", false)
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en VentaOroRepository.AnularPagoAsync: {ex.Message}");
            return Respuesta<bool>.Fail("Ocurrió un error interno al anular el pago.", "error", false);
        }
    }

    public async Task<Respuesta<bool>> AnularVentaAsync(int idVenta, string motivo)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_AnularVentaOro", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdVenta", SqlDbType.Int).Value = idVenta;
            cmd.Parameters.Add("@Motivo", SqlDbType.NVarChar, 200).Value = motivo;

            var pResultado = new SqlParameter("@Resultado", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };
            cmd.Parameters.Add(pResultado);

            await con.OpenAsync();
            await cmd.ExecuteNonQueryAsync();

            int resultado = pResultado.Value != DBNull.Value ? Convert.ToInt32(pResultado.Value) : 0;

            return resultado switch
            {
                1 => Respuesta<bool>.Ok(true, "Venta anulada correctamente."),
                2 => Respuesta<bool>.Fail("Debe ingresar el motivo de anulación.", "warning", false),
                3 => Respuesta<bool>.Fail("La venta no existe o ya se encuentra anulada.", "warning", false),
                4 => Respuesta<bool>.Fail("No se puede anular esta venta porque tiene pagos activos. Anule primero los pagos.", "warning", false),
                _ => Respuesta<bool>.Fail("No fue posible anular la venta de oro.", "error", false)
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en VentaOroRepository.AnularVentaAsync: {ex.Message}");
            return Respuesta<bool>.Fail("Ocurrió un error interno al anular la venta.", "error", false);
        }
    }
}
