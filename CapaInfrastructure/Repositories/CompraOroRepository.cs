using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using CapaInfrastructure.DataBase;
using Microsoft.Data.SqlClient;
using System.Data;
using System.Diagnostics;

namespace CapaInfrastructure.Repositories;

public class CompraOroRepository(DbConnectionFactory connectionFactory) : ICompraOroRepository
{
    public async Task<Respuesta<DtoCompraRegistrada>> RegistrarCompraAsync(DtoRegistrarCompraOro compra, int idUsuario)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_RegistrarCompraOro", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdCliente", SqlDbType.Int).Value = compra.IdCliente;
            cmd.Parameters.Add("@IdUsuario", SqlDbType.Int).Value = idUsuario;

            cmd.Parameters.Add(new SqlParameter("@CantidadGramos", SqlDbType.Decimal)
            {
                Precision = 12,
                Scale = 3,
                Value = compra.CantidadGramos
            });

            cmd.Parameters.Add(new SqlParameter("@PrecioGramo", SqlDbType.Decimal)
            {
                Precision = 14,
                Scale = 2,
                Value = compra.PrecioGramo
            });

            cmd.Parameters.Add(new SqlParameter("@TotalBs", SqlDbType.Decimal)
            {
                Precision = 14,
                Scale = 2,
                Value = compra.TotalBs.HasValue ? (object)compra.TotalBs.Value : DBNull.Value
            });

            cmd.Parameters.Add("@TipoPago", SqlDbType.NVarChar, 20).Value = compra.TipoPago;
            cmd.Parameters.Add("@Observacion", SqlDbType.NVarChar, 300).Value =
                (object?)compra.Observacion ?? DBNull.Value;

            var pIdGenerada = new SqlParameter("@IdCompraGenerada", SqlDbType.Int)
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
            string codigoGenerado = pCodigoGenerado.Value != DBNull.Value ? pCodigoGenerado.Value.ToString() ?? string.Empty : string.Empty;

            return resultado switch
            {
                1 => Respuesta<DtoCompraRegistrada>.Ok(
                    new DtoCompraRegistrada { IdCompra = idGenerada, CodigoCompra = codigoGenerado },
                    $"Compra {codigoGenerado} registrada correctamente."),
                2 => Respuesta<DtoCompraRegistrada>.Fail(
                    "La cantidad en gramos, precio, total o tipo de pago no son válidos.", "warning"),
                3 => Respuesta<DtoCompraRegistrada>.Fail(
                    "El cliente seleccionado no existe o se encuentra inactivo.", "warning"),
                _ => Respuesta<DtoCompraRegistrada>.Fail(
                    "No fue posible registrar la compra de oro.", "error")
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en CompraOroRepository.RegistrarCompraAsync: {ex.Message}");
            return Respuesta<DtoCompraRegistrada>.Fail("Ocurrió un error interno al registrar la compra de oro.", "error");
        }
    }

    public async Task<Respuesta<List<DtoCompraOro>>> ListarComprasAsync(
        DateTime? fechaInicio,
        DateTime? fechaFin,
        int idCliente,
        string? tipoPago,
        string? buscar,
        bool soloActivos)
    {
        var lista = new List<DtoCompraOro>();

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ListarComprasOro", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@FechaInicio", SqlDbType.Date).Value =
                fechaInicio.HasValue ? (object)fechaInicio.Value.Date : DBNull.Value;
            cmd.Parameters.Add("@FechaFin", SqlDbType.Date).Value =
                fechaFin.HasValue ? (object)fechaFin.Value.Date : DBNull.Value;
            cmd.Parameters.Add("@IdCliente", SqlDbType.Int).Value = idCliente;
            cmd.Parameters.Add("@TipoPago", SqlDbType.NVarChar, 20).Value = (object?)tipoPago ?? DBNull.Value;
            cmd.Parameters.Add("@Buscar", SqlDbType.NVarChar, 100).Value = (object?)buscar ?? DBNull.Value;
            cmd.Parameters.Add("@SoloActivos", SqlDbType.Bit).Value = soloActivos;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                lista.Add(new DtoCompraOro
                {
                    IdCompra = Convert.ToInt32(reader["IdCompra"]),
                    CodigoCompra = reader["CodigoCompra"]?.ToString() ?? string.Empty,
                    IdCliente = Convert.ToInt32(reader["IdCliente"]),
                    ClienteCi = reader["ClienteCi"]?.ToString() ?? string.Empty,
                    ClienteNombre = reader["ClienteNombre"]?.ToString() ?? string.Empty,
                    IdUsuario = Convert.ToInt32(reader["IdUsuario"]),
                    Usuario = reader["Usuario"]?.ToString() ?? string.Empty,
                    CantidadGramos = Convert.ToDecimal(reader["CantidadGramos"]),
                    PrecioGramo = Convert.ToDecimal(reader["PrecioGramo"]),
                    TotalBs = Convert.ToDecimal(reader["TotalBs"]),
                    TipoPago = reader["TipoPago"]?.ToString() ?? string.Empty,
                    Observacion = reader["Observacion"]?.ToString() ?? string.Empty,
                    FechaCompraLocal = reader["FechaCompraLocal"]?.ToString() ?? string.Empty,
                    Activo = Convert.ToBoolean(reader["Activo"])
                });
            }

            return Respuesta<List<DtoCompraOro>>.Ok(lista, "Compras listadas correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en CompraOroRepository.ListarComprasAsync: {ex.Message}");
            return Respuesta<List<DtoCompraOro>>.Fail("No fue posible listar las compras de oro.", "error", []);
        }
    }

    public async Task<Respuesta<DtoCompraOro>> ObtenerCompraPorIdAsync(int idCompra)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ObtenerCompraPorId", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdCompra", SqlDbType.Int).Value = idCompra;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            if (!await reader.ReadAsync())
                return Respuesta<DtoCompraOro>.Fail("No se encontró la compra solicitada.", "warning");

            var compra = new DtoCompraOro
            {
                IdCompra = Convert.ToInt32(reader["IdCompra"]),
                CodigoCompra = reader["CodigoCompra"]?.ToString() ?? string.Empty,
                IdCliente = Convert.ToInt32(reader["IdCliente"]),
                ClienteCi = reader["ClienteCi"]?.ToString() ?? string.Empty,
                ClienteNombre = reader["ClienteNombre"]?.ToString() ?? string.Empty,
                ClienteCelular = reader["ClienteCelular"]?.ToString() ?? string.Empty,
                ClienteDireccion = reader["ClienteDireccion"]?.ToString() ?? string.Empty,
                IdUsuario = Convert.ToInt32(reader["IdUsuario"]),
                Usuario = reader["Usuario"]?.ToString() ?? string.Empty,
                CantidadGramos = Convert.ToDecimal(reader["CantidadGramos"]),
                PrecioGramo = Convert.ToDecimal(reader["PrecioGramo"]),
                TotalBs = Convert.ToDecimal(reader["TotalBs"]),
                TipoPago = reader["TipoPago"]?.ToString() ?? string.Empty,
                Observacion = reader["Observacion"]?.ToString() ?? string.Empty,
                FechaCompraLocal = reader["FechaCompraLocal"]?.ToString() ?? string.Empty,
                Activo = Convert.ToBoolean(reader["Activo"])
            };

            return Respuesta<DtoCompraOro>.Ok(compra, "Detalle de compra obtenido correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en CompraOroRepository.ObtenerCompraPorIdAsync: {ex.Message}");
            return Respuesta<DtoCompraOro>.Fail("No fue posible obtener el detalle de la compra.", "error");
        }
    }

    public async Task<Respuesta<bool>> AnularCompraAsync(int idCompra, string motivo)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_AnularCompraOro", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdCompra", SqlDbType.Int).Value = idCompra;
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
                1 => Respuesta<bool>.Ok(true, "Compra anulada correctamente."),
                2 => Respuesta<bool>.Fail("Debe ingresar el motivo de anulación.", "warning", false),
                3 => Respuesta<bool>.Fail("La compra no existe o ya se encuentra anulada.", "warning", false),
                _ => Respuesta<bool>.Fail("No fue posible anular la compra de oro.", "error", false)
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en CompraOroRepository.AnularCompraAsync: {ex.Message}");
            return Respuesta<bool>.Fail("Ocurrió un error interno al anular la compra.", "error", false);
        }
    }
}
