using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using CapaInfrastructure.DataBase;
using Microsoft.Data.SqlClient;
using System.Data;
using System.Diagnostics;

namespace CapaInfrastructure.Repositories;

public class ClienteRepository(DbConnectionFactory connectionFactory) : IClienteRepository
{
    public async Task<Respuesta<bool>> GuardarOrEditAsync(DtoGuardarCliente cliente)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_GuardarOrEditCliente", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdCliente", SqlDbType.Int).Value = cliente.IdCliente;
            cmd.Parameters.Add("@NroCi", SqlDbType.NVarChar, 20).Value = cliente.NroCi;
            cmd.Parameters.Add("@Nombres", SqlDbType.NVarChar, 100).Value = cliente.Nombres;
            cmd.Parameters.Add("@Apellidos", SqlDbType.NVarChar, 100).Value = cliente.Apellidos;
            cmd.Parameters.Add("@Celular", SqlDbType.NVarChar, 20).Value = (object?)cliente.Celular ?? DBNull.Value;
            cmd.Parameters.Add("@Direccion", SqlDbType.NVarChar, 200).Value = (object?)cliente.Direccion ?? DBNull.Value;
            cmd.Parameters.Add("@Activo", SqlDbType.Bit).Value = cliente.Activo;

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
                1 => Respuesta<bool>.Fail("Ya existe un cliente registrado con ese número de CI.", "warning", false),
                2 => Respuesta<bool>.Ok(true, "Cliente registrado correctamente."),
                3 => Respuesta<bool>.Ok(true, "Datos del cliente actualizados correctamente."),
                _ => Respuesta<bool>.Fail("No fue posible guardar los datos del cliente.", "error", false)
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en ClienteRepository.GuardarOrEditAsync: {ex.Message}");
            return Respuesta<bool>.Fail("Ocurrió un error interno al guardar el cliente.", "error", false);
        }
    }

    public async Task<Respuesta<DtoPaginado<DtoCliente>>> ListarPaginadoAsync(int omitir, int tamanoPagina, string? buscar)
    {
        var paginado = new DtoPaginado<DtoCliente>();

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ListarClientesPaginado", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@Omitir", SqlDbType.Int).Value = omitir;
            cmd.Parameters.Add("@TamanoPagina", SqlDbType.Int).Value = tamanoPagina;
            cmd.Parameters.Add("@Buscar", SqlDbType.NVarChar, 100).Value = (object?)buscar ?? DBNull.Value;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                if (paginado.Registros.Count == 0)
                {
                    paginado.TotalRegistros = Convert.ToInt32(reader["TotalRegistros"]);
                    paginado.TotalFiltrados = Convert.ToInt32(reader["TotalFiltrados"]);
                }

                paginado.Registros.Add(new DtoCliente
                {
                    IdCliente = Convert.ToInt32(reader["IdCliente"]),
                    NroCi = reader["NroCi"]?.ToString() ?? string.Empty,
                    Nombres = reader["Nombres"]?.ToString() ?? string.Empty,
                    Apellidos = reader["Apellidos"]?.ToString() ?? string.Empty,
                    Celular = reader["Celular"]?.ToString() ?? string.Empty,
                    Direccion = reader["Direccion"]?.ToString() ?? string.Empty,
                    Activo = Convert.ToBoolean(reader["Activo"]),
                    FechaCreacionLocal = reader["FechaCreacionLocal"]?.ToString() ?? string.Empty
                });
            }

            return Respuesta<DtoPaginado<DtoCliente>>.Ok(paginado, "Clientes listados correctamente.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en ClienteRepository.ListarPaginadoAsync: {ex.Message}");
            return Respuesta<DtoPaginado<DtoCliente>>.Fail("No fue posible listar los clientes.", "error", paginado);
        }
    }

    public async Task<Respuesta<List<DtoCliente>>> FiltrarAsync(string busqueda)
    {
        var lista = new List<DtoCliente>();

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_FiltroClientes", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@Busqueda", SqlDbType.NVarChar, 100).Value = busqueda;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                lista.Add(new DtoCliente
                {
                    IdCliente = Convert.ToInt32(reader["IdCliente"]),
                    NroCi = reader["NroCi"]?.ToString() ?? string.Empty,
                    Nombres = reader["Nombres"]?.ToString() ?? string.Empty,
                    Apellidos = reader["Apellidos"]?.ToString() ?? string.Empty,
                    Celular = reader["Celular"]?.ToString() ?? string.Empty,
                    Direccion = reader["Direccion"]?.ToString() ?? string.Empty,
                    Activo = true
                });
            }

            return Respuesta<List<DtoCliente>>.Ok(lista, "Filtro de clientes ejecutado.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en ClienteRepository.FiltrarAsync: {ex.Message}");
            return Respuesta<List<DtoCliente>>.Fail("Error al buscar clientes.", "error", []);
        }
    }

    public async Task<Respuesta<DtoCliente>> ObtenerPorCiAsync(string nroCi)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ObtenerClientePorCi", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@NroCi", SqlDbType.NVarChar, 20).Value = nroCi;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            if (!await reader.ReadAsync())
                return Respuesta<DtoCliente>.Fail("No se encontró ningún cliente con ese número de CI.", "warning");

            var cliente = new DtoCliente
            {
                IdCliente = Convert.ToInt32(reader["IdCliente"]),
                NroCi = reader["NroCi"]?.ToString() ?? string.Empty,
                Nombres = reader["Nombres"]?.ToString() ?? string.Empty,
                Apellidos = reader["Apellidos"]?.ToString() ?? string.Empty,
                Celular = reader["Celular"]?.ToString() ?? string.Empty,
                Direccion = reader["Direccion"]?.ToString() ?? string.Empty,
                Activo = Convert.ToBoolean(reader["Activo"])
            };

            return Respuesta<DtoCliente>.Ok(cliente, "Cliente encontrado.");
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en ClienteRepository.ObtenerPorCiAsync: {ex.Message}");
            return Respuesta<DtoCliente>.Fail("Error al consultar el cliente por CI.", "error");
        }
    }
}
