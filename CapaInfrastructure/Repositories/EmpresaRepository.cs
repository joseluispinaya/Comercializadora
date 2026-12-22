using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using CapaInfrastructure.DataBase;
using Microsoft.Data.SqlClient;
using System.Data;
using System.Diagnostics;

namespace CapaInfrastructure.Repositories;

public class EmpresaRepository(DbConnectionFactory connectionFactory) : IEmpresaRepository
{
    public async Task<Respuesta<bool>> GuardarOrEditAsync(DtoGuardarEmpresa empresa)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_GuardarOrEditEmpresa", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdEmpresa", SqlDbType.Int).Value = empresa.IdEmpresa;
            cmd.Parameters.Add("@RazonSocial", SqlDbType.NVarChar, 150).Value = empresa.RazonSocial;
            cmd.Parameters.Add("@Nit", SqlDbType.NVarChar, 30).Value = (object?)empresa.Nit ?? DBNull.Value;
            cmd.Parameters.Add("@ContactoNombre", SqlDbType.NVarChar, 100).Value = (object?)empresa.ContactoNombre ?? DBNull.Value;
            cmd.Parameters.Add("@Telefono", SqlDbType.NVarChar, 30).Value = (object?)empresa.Telefono ?? DBNull.Value;
            cmd.Parameters.Add("@Direccion", SqlDbType.NVarChar, 200).Value = (object?)empresa.Direccion ?? DBNull.Value;
            cmd.Parameters.Add("@Activo", SqlDbType.Bit).Value = empresa.Activo;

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
                1 => Respuesta<bool>.Fail("Ya existe una empresa registrada con esa razón social.", "warning", false),
                2 => Respuesta<bool>.Ok(true, "Empresa registrada correctamente."),
                3 => Respuesta<bool>.Ok(true, "Datos de la empresa actualizados correctamente."),
                _ => Respuesta<bool>.Fail("No fue posible guardar los datos de la empresa.", "error", false)
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en EmpresaRepository.GuardarOrEditAsync: {ex.Message}");
            return Respuesta<bool>.Fail("Ocurrió un error interno al guardar la empresa.", "error", false);
        }
    }

    public async Task<Respuesta<List<DtoEmpresa>>> ListarAsync(bool soloActivos = false)
    {
        var lista = new List<DtoEmpresa>();

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ListaEmpresas", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@SoloActivos", SqlDbType.Bit).Value = soloActivos;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                lista.Add(new DtoEmpresa
                {
                    IdEmpresa = Convert.ToInt32(reader["IdEmpresa"]),
                    RazonSocial = reader["RazonSocial"]?.ToString() ?? string.Empty,
                    Nit = reader["Nit"]?.ToString() ?? string.Empty,
                    ContactoNombre = reader["ContactoNombre"]?.ToString() ?? string.Empty,
                    Telefono = reader["Telefono"]?.ToString() ?? string.Empty,
                    Direccion = reader["Direccion"]?.ToString() ?? string.Empty,
                    Activo = Convert.ToBoolean(reader["Activo"]),
                    FechaCreacionLocal = reader["FechaCreacionLocal"]?.ToString() ?? string.Empty
                });
            }

            return Respuesta<List<DtoEmpresa>>.Ok(lista, "Empresas listadas correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en EmpresaRepository.ListarAsync: {ex.Message}");
            return Respuesta<List<DtoEmpresa>>.Fail("No fue posible listar las empresas.", "error", []);
        }
    }

    public async Task<Respuesta<List<DtoEmpresa>>> FiltrarAsync(string busqueda)
    {
        var lista = new List<DtoEmpresa>();

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_FiltroEmpresas", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@Busqueda", SqlDbType.NVarChar, 100).Value = busqueda;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                lista.Add(new DtoEmpresa
                {
                    IdEmpresa = Convert.ToInt32(reader["IdEmpresa"]),
                    RazonSocial = reader["RazonSocial"]?.ToString() ?? string.Empty,
                    Nit = reader["Nit"]?.ToString() ?? string.Empty,
                    ContactoNombre = reader["ContactoNombre"]?.ToString() ?? string.Empty,
                    Telefono = reader["Telefono"]?.ToString() ?? string.Empty,
                    Activo = true
                });
            }

            return Respuesta<List<DtoEmpresa>>.Ok(lista, "Filtro de empresas ejecutado.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en EmpresaRepository.FiltrarAsync: {ex.Message}");
            return Respuesta<List<DtoEmpresa>>.Fail("Error al buscar empresas.", "error", []);
        }
    }
}
