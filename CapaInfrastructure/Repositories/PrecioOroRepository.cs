using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using CapaInfrastructure.DataBase;
using Microsoft.Data.SqlClient;
using System.Data;
using System.Diagnostics;

namespace CapaInfrastructure.Repositories;

public class PrecioOroRepository(DbConnectionFactory connectionFactory) : IPrecioOroRepository
{
    public async Task<Respuesta<DtoPrecioOro>> ObtenerPrecioOroVigenteAsync()
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ObtenerPrecioOroVigente", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            if (!await reader.ReadAsync())
                return Respuesta<DtoPrecioOro>.Fail("Aún no se ha registrado un precio vigente para el gramo de oro.", "warning");

            var precio = new DtoPrecioOro
            {
                IdPrecio = Convert.ToInt32(reader["IdPrecio"]),
                PrecioCompraGramo = Convert.ToDecimal(reader["PrecioCompraGramo"]),
                PrecioReferenciaBolsa = reader["PrecioReferenciaBolsa"] == DBNull.Value
                    ? null
                    : Convert.ToDecimal(reader["PrecioReferenciaBolsa"]),
                Observacion = reader["Observacion"]?.ToString() ?? string.Empty,
                IdUsuario = Convert.ToInt32(reader["IdUsuario"]),
                Usuario = reader["Usuario"]?.ToString() ?? string.Empty,
                FechaRegistroLocal = reader["FechaRegistroLocal"]?.ToString() ?? string.Empty,
                Activo = true
            };

            return Respuesta<DtoPrecioOro>.Ok(precio, "Precio vigente obtenido correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en ObtenerPrecioOroVigenteAsync: {ex.Message}");
            return Respuesta<DtoPrecioOro>.Fail("Ocurrió un error al consultar el precio vigente del oro.", "error");
        }
    }

    public async Task<Respuesta<int>> RegistrarPrecioOroAsync(DtoRegistrarPrecioOro precio, int idUsuario)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_RegistrarPrecioOro", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            var pCompra = new SqlParameter("@PrecioCompraGramo", SqlDbType.Decimal)
            {
                Precision = 14,
                Scale = 2,
                Value = precio.PrecioCompraGramo
            };
            cmd.Parameters.Add(pCompra);

            var pBolsa = new SqlParameter("@PrecioReferenciaBolsa", SqlDbType.Decimal)
            {
                Precision = 14,
                Scale = 2,
                Value = precio.PrecioReferenciaBolsa.HasValue
                    ? (object)precio.PrecioReferenciaBolsa.Value
                    : DBNull.Value
            };
            cmd.Parameters.Add(pBolsa);

            cmd.Parameters.Add("@Observacion", SqlDbType.NVarChar, 200).Value =
                (object?)precio.Observacion ?? DBNull.Value;
            cmd.Parameters.Add("@IdUsuario", SqlDbType.Int).Value = idUsuario;

            var pIdGenerado = new SqlParameter("@IdPrecioGenerado", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };
            var pResultado = new SqlParameter("@Resultado", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };
            cmd.Parameters.Add(pIdGenerado);
            cmd.Parameters.Add(pResultado);

            await con.OpenAsync();
            await cmd.ExecuteNonQueryAsync();

            int resultado = pResultado.Value != DBNull.Value ? Convert.ToInt32(pResultado.Value) : 0;
            int idGenerado = pIdGenerado.Value != DBNull.Value ? Convert.ToInt32(pIdGenerado.Value) : 0;

            return resultado switch
            {
                1 => Respuesta<int>.Ok(idGenerado, "Nuevo precio del oro registrado y activado correctamente."),
                2 => Respuesta<int>.Fail("El precio por gramo y la referencia de bolsa deben ser mayores a 0.", "warning", 0),
                _ => Respuesta<int>.Fail("No fue posible registrar el precio del oro.", "error", 0)
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en RegistrarPrecioOroAsync: {ex.Message}");
            return Respuesta<int>.Fail("Ocurrió un error interno al registrar el precio del oro.", "error", 0);
        }
    }

    public async Task<Respuesta<List<DtoPrecioOro>>> ListarHistorialPrecioOroAsync(DateTime? fechaInicio, DateTime? fechaFin)
    {
        var lista = new List<DtoPrecioOro>();

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ListarHistorialPrecioOro", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@FechaInicio", SqlDbType.Date).Value =
                fechaInicio.HasValue ? (object)fechaInicio.Value.Date : DBNull.Value;
            cmd.Parameters.Add("@FechaFin", SqlDbType.Date).Value =
                fechaFin.HasValue ? (object)fechaFin.Value.Date : DBNull.Value;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                lista.Add(new DtoPrecioOro
                {
                    IdPrecio = Convert.ToInt32(reader["IdPrecio"]),
                    PrecioCompraGramo = Convert.ToDecimal(reader["PrecioCompraGramo"]),
                    PrecioReferenciaBolsa = reader["PrecioReferenciaBolsa"] == DBNull.Value
                        ? null
                        : Convert.ToDecimal(reader["PrecioReferenciaBolsa"]),
                    Observacion = reader["Observacion"]?.ToString() ?? string.Empty,
                    IdUsuario = Convert.ToInt32(reader["IdUsuario"]),
                    Usuario = reader["Usuario"]?.ToString() ?? string.Empty,
                    FechaRegistroLocal = reader["FechaRegistroLocal"]?.ToString() ?? string.Empty,
                    Activo = Convert.ToBoolean(reader["Activo"])
                });
            }

            return Respuesta<List<DtoPrecioOro>>.Ok(lista, "Historial de precios obtenido correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en ListarHistorialPrecioOroAsync: {ex.Message}");
            return Respuesta<List<DtoPrecioOro>>.Fail("No fue posible listar el historial de precios.", "error", []);
        }
    }
}
