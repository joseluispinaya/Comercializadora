using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using CapaInfrastructure.DataBase;
using Microsoft.Data.SqlClient;
using System.Data;
using System.Diagnostics;

namespace CapaInfrastructure.Repositories;

public class ConfiguracionRepository(DbConnectionFactory connectionFactory) : IConfiguracionRepository
{
    public async Task<Respuesta<DtoConfiguracion>> ObtenerConfiguracionAsync()
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ObtenerConfiguracion", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            if (!await reader.ReadAsync())
                return Respuesta<DtoConfiguracion>.Fail("No se encontró la configuración de la comercializadora.", "warning");

            var config = new DtoConfiguracion
            {
                IdConfiguracion = Convert.ToInt32(reader["IdConfiguracion"]),
                NombreComercial = reader["NombreComercial"]?.ToString() ?? string.Empty,
                Propietario = reader["Propietario"]?.ToString() ?? string.Empty,
                Nit = reader["Nit"]?.ToString() ?? string.Empty,
                Telefono = reader["Telefono"]?.ToString() ?? string.Empty,
                Direccion = reader["Direccion"]?.ToString() ?? string.Empty,
                Ciudad = reader["Ciudad"]?.ToString() ?? string.Empty,
                MonedaNombre = reader["MonedaNombre"]?.ToString() ?? string.Empty,
                MonedaSimbolo = reader["MonedaSimbolo"]?.ToString() ?? string.Empty,
                LogoUrl = reader["LogoUrl"]?.ToString() ?? string.Empty,
                IdUsuarioActualizacion = Convert.ToInt32(reader["IdUsuarioActualizacion"]),
                UsuarioActualizacion = reader["UsuarioActualizacion"]?.ToString() ?? string.Empty,
                FechaActualizacionLocal = reader["FechaActualizacionLocal"]?.ToString() ?? string.Empty
            };

            return Respuesta<DtoConfiguracion>.Ok(config, "Configuración obtenida correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en ObtenerConfiguracionAsync: {ex.Message}");
            return Respuesta<DtoConfiguracion>.Fail("Ocurrió un error al obtener la configuración.", "error");
        }
    }

    public async Task<Respuesta<bool>> GuardarConfiguracionAsync(DtoGuardarConfiguracion config, int idUsuario)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_GuardarConfiguracion", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@NombreComercial", SqlDbType.NVarChar, 150).Value = config.NombreComercial;
            cmd.Parameters.Add("@Propietario", SqlDbType.NVarChar, 120).Value = (object?)config.Propietario ?? DBNull.Value;
            cmd.Parameters.Add("@Nit", SqlDbType.NVarChar, 30).Value = (object?)config.Nit ?? DBNull.Value;
            cmd.Parameters.Add("@Telefono", SqlDbType.NVarChar, 30).Value = (object?)config.Telefono ?? DBNull.Value;
            cmd.Parameters.Add("@Direccion", SqlDbType.NVarChar, 250).Value = (object?)config.Direccion ?? DBNull.Value;
            cmd.Parameters.Add("@Ciudad", SqlDbType.NVarChar, 80).Value = config.Ciudad;
            cmd.Parameters.Add("@MonedaNombre", SqlDbType.NVarChar, 30).Value = config.MonedaNombre;
            cmd.Parameters.Add("@MonedaSimbolo", SqlDbType.NVarChar, 10).Value = config.MonedaSimbolo;
            cmd.Parameters.Add("@LogoUrl", SqlDbType.NVarChar, 500).Value = (object?)config.LogoUrl ?? DBNull.Value;
            cmd.Parameters.Add("@IdUsuario", SqlDbType.Int).Value = idUsuario;

            var paramResultado = new SqlParameter("@Resultado", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };
            cmd.Parameters.Add(paramResultado);

            await con.OpenAsync();
            await cmd.ExecuteNonQueryAsync();

            int resultado = paramResultado.Value != DBNull.Value ? Convert.ToInt32(paramResultado.Value) : 0;

            return resultado == 1
                ? Respuesta<bool>.Ok(true, "Configuración guardada correctamente.")
                : Respuesta<bool>.Fail("No fue posible guardar la configuración.", "error", false);
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en GuardarConfiguracionAsync: {ex.Message}");
            return Respuesta<bool>.Fail("Ocurrió un error interno al guardar la configuración.", "error", false);
        }
    }
}
