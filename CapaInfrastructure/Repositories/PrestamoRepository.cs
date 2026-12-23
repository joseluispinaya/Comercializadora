using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using CapaInfrastructure.DataBase;
using Microsoft.Data.SqlClient;
using System.Data;
using System.Diagnostics;
using System.Globalization;

namespace CapaInfrastructure.Repositories;

public class PrestamoRepository(DbConnectionFactory connectionFactory) : IPrestamoRepository
{
    public async Task<Respuesta<DtoPrestamoRegistrado>> RegistrarPrestamoAsync(
        DtoRegistrarPrestamo prestamo,
        DateTime fechaCancelacion,
        int idUsuario)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_RegistrarPrestamo", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdCliente", SqlDbType.Int).Value = prestamo.IdCliente;
            cmd.Parameters.Add("@IdUsuario", SqlDbType.Int).Value = idUsuario;

            cmd.Parameters.Add(new SqlParameter("@MontoCapital", SqlDbType.Decimal)
            {
                Precision = 14,
                Scale = 2,
                Value = prestamo.MontoCapital
            });

            cmd.Parameters.Add(new SqlParameter("@MontoInteres", SqlDbType.Decimal)
            {
                Precision = 14,
                Scale = 2,
                Value = prestamo.MontoInteres
            });

            cmd.Parameters.Add("@FechaCancelacion", SqlDbType.Date).Value = fechaCancelacion.Date;
            cmd.Parameters.Add("@Garantia", SqlDbType.NVarChar, 300).Value = (object?)prestamo.Garantia ?? DBNull.Value;
            cmd.Parameters.Add("@Observacion", SqlDbType.NVarChar, 300).Value = (object?)prestamo.Observacion ?? DBNull.Value;

            var pIdGenerado = new SqlParameter("@IdPrestamoGenerado", SqlDbType.Int)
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

            cmd.Parameters.Add(pIdGenerado);
            cmd.Parameters.Add(pCodigoGenerado);
            cmd.Parameters.Add(pResultado);

            await con.OpenAsync();
            await cmd.ExecuteNonQueryAsync();

            int resultado = pResultado.Value != DBNull.Value ? Convert.ToInt32(pResultado.Value) : 0;
            int idGenerado = pIdGenerado.Value != DBNull.Value ? Convert.ToInt32(pIdGenerado.Value) : 0;
            string codigo = pCodigoGenerado.Value != DBNull.Value ? pCodigoGenerado.Value.ToString() ?? string.Empty : string.Empty;

            return resultado switch
            {
                1 => Respuesta<DtoPrestamoRegistrado>.Ok(
                    new DtoPrestamoRegistrado { IdPrestamo = idGenerado, CodigoPrestamo = codigo },
                    $"Préstamo {codigo} registrado correctamente."),
                2 => Respuesta<DtoPrestamoRegistrado>.Fail(
                    "El capital, interés o fecha de cancelación no son válidos.", "warning"),
                3 => Respuesta<DtoPrestamoRegistrado>.Fail(
                    "El cliente seleccionado no existe o se encuentra inactivo.", "warning"),
                _ => Respuesta<DtoPrestamoRegistrado>.Fail(
                    "No fue posible registrar el préstamo.", "error")
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en PrestamoRepository.RegistrarPrestamoAsync: {ex.Message}");
            return Respuesta<DtoPrestamoRegistrado>.Fail("Ocurrió un error interno al registrar el préstamo.", "error");
        }
    }

    public async Task<Respuesta<List<DtoPrestamo>>> ListarPrestamosAsync(
        DateTime? fechaInicio,
        DateTime? fechaFin,
        int idCliente,
        int idEstadoPago,
        bool soloDeudores,
        string? buscar,
        bool soloActivos)
    {
        var lista = new List<DtoPrestamo>();

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ListarPrestamos", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@FechaInicio", SqlDbType.Date).Value =
                fechaInicio.HasValue ? (object)fechaInicio.Value.Date : DBNull.Value;
            cmd.Parameters.Add("@FechaFin", SqlDbType.Date).Value =
                fechaFin.HasValue ? (object)fechaFin.Value.Date : DBNull.Value;
            cmd.Parameters.Add("@IdCliente", SqlDbType.Int).Value = idCliente;
            cmd.Parameters.Add("@IdEstadoPago", SqlDbType.Int).Value = idEstadoPago;
            cmd.Parameters.Add("@SoloDeudores", SqlDbType.Bit).Value = soloDeudores;
            cmd.Parameters.Add("@Buscar", SqlDbType.NVarChar, 100).Value = (object?)buscar ?? DBNull.Value;
            cmd.Parameters.Add("@SoloActivos", SqlDbType.Bit).Value = soloActivos;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                lista.Add(new DtoPrestamo
                {
                    IdPrestamo = Convert.ToInt32(reader["IdPrestamo"]),
                    CodigoPrestamo = reader["CodigoPrestamo"]?.ToString() ?? string.Empty,
                    IdCliente = Convert.ToInt32(reader["IdCliente"]),
                    ClienteCi = reader["ClienteCi"]?.ToString() ?? string.Empty,
                    ClienteNombre = reader["ClienteNombre"]?.ToString() ?? string.Empty,
                    ClienteCelular = reader["ClienteCelular"]?.ToString() ?? string.Empty,
                    IdUsuario = Convert.ToInt32(reader["IdUsuario"]),
                    Usuario = reader["Usuario"]?.ToString() ?? string.Empty,
                    MontoCapital = Convert.ToDecimal(reader["MontoCapital"]),
                    MontoInteres = Convert.ToDecimal(reader["MontoInteres"]),
                    MontoTotal = Convert.ToDecimal(reader["MontoTotal"]),
                    TotalAbonado = Convert.ToDecimal(reader["TotalAbonado"]),
                    SaldoPendiente = Convert.ToDecimal(reader["SaldoPendiente"]),
                    Garantia = reader["Garantia"]?.ToString() ?? string.Empty,
                    FechaPrestamoLocal = reader["FechaPrestamoLocal"]?.ToString() ?? string.Empty,
                    FechaCancelacionStr = reader["FechaCancelacionStr"]?.ToString() ?? string.Empty,
                    FechaCancelacionRealLocal = reader["FechaCancelacionRealLocal"]?.ToString() ?? string.Empty,
                    IdEstadoPago = Convert.ToInt32(reader["IdEstadoPago"]),
                    EstadoPago = reader["EstadoPago"]?.ToString() ?? string.Empty,
                    EstaVencido = Convert.ToInt32(reader["EstaVencido"]) == 1,
                    Observacion = reader["Observacion"]?.ToString() ?? string.Empty,
                    Activo = Convert.ToBoolean(reader["Activo"])
                });
            }

            return Respuesta<List<DtoPrestamo>>.Ok(lista, "Préstamos listados correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en PrestamoRepository.ListarPrestamosAsync: {ex.Message}");
            return Respuesta<List<DtoPrestamo>>.Fail("No fue posible listar los préstamos.", "error", []);
        }
    }

    public async Task<Respuesta<DtoPrestamoCompleto>> ObtenerPrestamoCompletoAsync(int idPrestamo)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ObtenerPrestamoCompleto", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdPrestamo", SqlDbType.Int).Value = idPrestamo;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            // RESULTADO 1: Cabecera del préstamo
            if (!await reader.ReadAsync())
                return Respuesta<DtoPrestamoCompleto>.Fail("No se encontró el préstamo solicitado.", "warning");

            var completo = new DtoPrestamoCompleto
            {
                Cabecera = new DtoPrestamo
                {
                    IdPrestamo = Convert.ToInt32(reader["IdPrestamo"]),
                    CodigoPrestamo = reader["CodigoPrestamo"]?.ToString() ?? string.Empty,
                    IdCliente = Convert.ToInt32(reader["IdCliente"]),
                    ClienteCi = reader["ClienteCi"]?.ToString() ?? string.Empty,
                    ClienteNombres = reader["ClienteNombres"]?.ToString() ?? string.Empty,
                    ClienteApellidos = reader["ClienteApellidos"]?.ToString() ?? string.Empty,
                    ClienteNombre = reader["ClienteNombreCompleto"]?.ToString() ?? string.Empty,
                    ClienteCelular = reader["ClienteCelular"]?.ToString() ?? string.Empty,
                    ClienteDireccion = reader["ClienteDireccion"]?.ToString() ?? string.Empty,
                    IdUsuario = Convert.ToInt32(reader["IdUsuario"]),
                    Usuario = reader["Usuario"]?.ToString() ?? string.Empty,
                    MontoCapital = Convert.ToDecimal(reader["MontoCapital"]),
                    MontoInteres = Convert.ToDecimal(reader["MontoInteres"]),
                    MontoTotal = Convert.ToDecimal(reader["MontoTotal"]),
                    TotalAbonado = Convert.ToDecimal(reader["TotalAbonado"]),
                    SaldoPendiente = Convert.ToDecimal(reader["SaldoPendiente"]),
                    Garantia = reader["Garantia"]?.ToString() ?? string.Empty,
                    FechaPrestamoLocal = reader["FechaPrestamoLocal"]?.ToString() ?? string.Empty,
                    FechaCancelacionStr = reader["FechaCancelacionStr"]?.ToString() ?? string.Empty,
                    FechaCancelacionRealLocal = reader["FechaCancelacionRealLocal"]?.ToString() ?? string.Empty,
                    IdEstadoPago = Convert.ToInt32(reader["IdEstadoPago"]),
                    EstadoPago = reader["EstadoPago"]?.ToString() ?? string.Empty,
                    EstaVencido = Convert.ToInt32(reader["EstaVencido"]) == 1,
                    Observacion = reader["Observacion"]?.ToString() ?? string.Empty,
                    Activo = Convert.ToBoolean(reader["Activo"])
                }
            };

            // RESULTADO 2: Historial de abonos del préstamo
            if (await reader.NextResultAsync())
            {
                while (await reader.ReadAsync())
                {
                    completo.Pagos.Add(new DtoPagoPrestamo
                    {
                        IdPagoPrestamo = Convert.ToInt32(reader["IdPagoPrestamo"]),
                        IdPrestamo = Convert.ToInt32(reader["IdPrestamo"]),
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

            return Respuesta<DtoPrestamoCompleto>.Ok(completo, "Detalle del préstamo obtenido correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en PrestamoRepository.ObtenerPrestamoCompletoAsync: {ex.Message}");
            return Respuesta<DtoPrestamoCompleto>.Fail("No fue posible obtener el detalle del préstamo.", "error");
        }
    }

    public async Task<Respuesta<DtoHistorialPrestamosCliente>> HistorialPorClienteAsync(int idCliente)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_HistorialPrestamosPorCliente", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdCliente", SqlDbType.Int).Value = idCliente;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            // RESULTADO 1: Resumen del cliente
            if (!await reader.ReadAsync())
                return Respuesta<DtoHistorialPrestamosCliente>.Fail("No se encontró el cliente solicitado.", "warning");

            var historial = new DtoHistorialPrestamosCliente
            {
                Resumen = new DtoResumenPrestamosCliente
                {
                    IdCliente = Convert.ToInt32(reader["IdCliente"]),
                    NroCi = reader["NroCi"]?.ToString() ?? string.Empty,
                    ClienteNombreCompleto = reader["ClienteNombreCompleto"]?.ToString() ?? string.Empty,
                    Celular = reader["Celular"]?.ToString() ?? string.Empty,
                    Direccion = reader["Direccion"]?.ToString() ?? string.Empty,
                    CantidadPrestamos = reader["CantidadPrestamos"] == DBNull.Value ? 0 : Convert.ToInt32(reader["CantidadPrestamos"]),
                    PrestamosActivos = reader["PrestamosActivos"] == DBNull.Value ? 0 : Convert.ToInt32(reader["PrestamosActivos"]),
                    PrestamosPagados = reader["PrestamosPagados"] == DBNull.Value ? 0 : Convert.ToInt32(reader["PrestamosPagados"]),
                    TotalCapitalPrestado = reader["TotalCapitalPrestado"] == DBNull.Value ? 0 : Convert.ToDecimal(reader["TotalCapitalPrestado"]),
                    TotalInteresAcordado = reader["TotalInteresAcordado"] == DBNull.Value ? 0 : Convert.ToDecimal(reader["TotalInteresAcordado"]),
                    TotalGeneral = reader["TotalGeneral"] == DBNull.Value ? 0 : Convert.ToDecimal(reader["TotalGeneral"]),
                    TotalAbonado = reader["TotalAbonado"] == DBNull.Value ? 0 : Convert.ToDecimal(reader["TotalAbonado"]),
                    SaldoPendienteTotal = reader["SaldoPendienteTotal"] == DBNull.Value ? 0 : Convert.ToDecimal(reader["SaldoPendienteTotal"])
                }
            };

            // RESULTADO 2: Lista de préstamos del cliente
            if (await reader.NextResultAsync())
            {
                while (await reader.ReadAsync())
                {
                    historial.Prestamos.Add(new DtoPrestamoHistorialItem
                    {
                        IdPrestamo = Convert.ToInt32(reader["IdPrestamo"]),
                        CodigoPrestamo = reader["CodigoPrestamo"]?.ToString() ?? string.Empty,
                        MontoCapital = Convert.ToDecimal(reader["MontoCapital"]),
                        MontoInteres = Convert.ToDecimal(reader["MontoInteres"]),
                        MontoTotal = Convert.ToDecimal(reader["MontoTotal"]),
                        TotalAbonado = Convert.ToDecimal(reader["TotalAbonado"]),
                        SaldoPendiente = Convert.ToDecimal(reader["SaldoPendiente"]),
                        Garantia = reader["Garantia"]?.ToString() ?? string.Empty,
                        FechaPrestamoLocal = reader["FechaPrestamoLocal"]?.ToString() ?? string.Empty,
                        FechaCancelacionStr = reader["FechaCancelacionStr"]?.ToString() ?? string.Empty,
                        FechaCancelacionRealLocal = reader["FechaCancelacionRealLocal"]?.ToString() ?? string.Empty,
                        IdEstadoPago = Convert.ToInt32(reader["IdEstadoPago"]),
                        EstadoPago = reader["EstadoPago"]?.ToString() ?? string.Empty,
                        EstaVencido = Convert.ToInt32(reader["EstaVencido"]) == 1,
                        CantidadPagos = Convert.ToInt32(reader["CantidadPagos"])
                    });
                }
            }

            return Respuesta<DtoHistorialPrestamosCliente>.Ok(historial, "Historial de préstamos obtenido correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en PrestamoRepository.HistorialPorClienteAsync: {ex.Message}");
            return Respuesta<DtoHistorialPrestamosCliente>.Fail("No fue posible consultar el historial del cliente.", "error");
        }
    }

    public async Task<Respuesta<DtoPagoPrestamoRegistrado>> RegistrarPagoAsync(DtoRegistrarPagoPrestamo pago, int idUsuario)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_RegistrarPagoPrestamo", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdPrestamo", SqlDbType.Int).Value = pago.IdPrestamo;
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
                1 => Respuesta<DtoPagoPrestamoRegistrado>.Ok(
                    new DtoPagoPrestamoRegistrado { IdPagoPrestamo = idPago, SaldoRestante = saldoRestante },
                    saldoRestante == 0
                        ? "Abono registrado. ¡El préstamo quedó completamente pagado!"
                        : $"Abono registrado correctamente. Saldo pendiente: Bs {saldoRestante.ToString("N2", CultureInfo.InvariantCulture)}."),
                2 => Respuesta<DtoPagoPrestamoRegistrado>.Fail(
                    "El monto pagado o el tipo de pago no son válidos.", "warning"),
                3 => Respuesta<DtoPagoPrestamoRegistrado>.Fail(
                    "El préstamo no existe, está anulado o ya se encuentra pagado.", "warning"),
                4 => Respuesta<DtoPagoPrestamoRegistrado>.Fail(
                    $"El monto a abonar supera el saldo pendiente actual (Bs {saldoRestante.ToString("N2", CultureInfo.InvariantCulture)}).", "warning"),
                _ => Respuesta<DtoPagoPrestamoRegistrado>.Fail(
                    "No fue posible registrar el abono del préstamo.", "error")
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en PrestamoRepository.RegistrarPagoAsync: {ex.Message}");
            return Respuesta<DtoPagoPrestamoRegistrado>.Fail("Ocurrió un error interno al registrar el abono.", "error");
        }
    }

    public async Task<Respuesta<bool>> AnularPagoAsync(int idPagoPrestamo, string motivo)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_AnularPagoPrestamo", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdPagoPrestamo", SqlDbType.Int).Value = idPagoPrestamo;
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
                1 => Respuesta<bool>.Ok(true, "Abono anulado y saldo del préstamo recalculado correctamente."),
                2 => Respuesta<bool>.Fail("Debe ingresar el motivo de anulación.", "warning", false),
                3 => Respuesta<bool>.Fail("El abono no existe o ya se encuentra anulado.", "warning", false),
                _ => Respuesta<bool>.Fail("No fue posible anular el abono.", "error", false)
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en PrestamoRepository.AnularPagoAsync: {ex.Message}");
            return Respuesta<bool>.Fail("Ocurrió un error interno al anular el abono.", "error", false);
        }
    }

    public async Task<Respuesta<bool>> AnularPrestamoAsync(int idPrestamo, string motivo)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_AnularPrestamo", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdPrestamo", SqlDbType.Int).Value = idPrestamo;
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
                1 => Respuesta<bool>.Ok(true, "Préstamo anulado correctamente."),
                2 => Respuesta<bool>.Fail("Debe ingresar el motivo de anulación.", "warning", false),
                3 => Respuesta<bool>.Fail("El préstamo no existe o ya se encuentra anulado.", "warning", false),
                4 => Respuesta<bool>.Fail("No se puede anular este préstamo porque tiene abonos activos. Anule primero los abonos.", "warning", false),
                _ => Respuesta<bool>.Fail("No fue posible anular el préstamo.", "error", false)
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en PrestamoRepository.AnularPrestamoAsync: {ex.Message}");
            return Respuesta<bool>.Fail("Ocurrió un error interno al anular el préstamo.", "error", false);
        }
    }
}
