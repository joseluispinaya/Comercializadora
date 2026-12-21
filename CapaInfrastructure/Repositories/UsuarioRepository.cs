using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;
using CapaInfrastructure.DataBase;
using Microsoft.Data.SqlClient;
using System.Data;
using System.Diagnostics;

namespace CapaInfrastructure.Repositories;

public class UsuarioRepository(DbConnectionFactory connectionFactory) : IUsuarioRepository
{
    public async Task<Respuesta<List<DtoRol>>> ListaRolesAsync()
    {
        var respuesta = new Respuesta<List<DtoRol>>
        {
            Estado = false,
            Valor = "error",
            Mensaje = "No fue posible cargar los roles.",
            Data = []
        };

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ListaRoles", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                respuesta.Data.Add(new DtoRol
                {
                    IdRol = Convert.ToInt32(reader["IdRol"]),
                    NombreRol = reader["NombreRol"]?.ToString() ?? string.Empty
                });
            }

            respuesta.Estado = true;
            respuesta.Valor = "success";
            respuesta.Mensaje = "Roles cargados correctamente.";
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en ListaRolesAsync: {ex.Message}");
            respuesta.Data = [];
        }

        return respuesta;
    }

    public async Task<Respuesta<DtoUsuarioLogin>> LoginUsuarioAsync(string correo)
    {
        var respuesta = new Respuesta<DtoUsuarioLogin>
        {
            Estado = false,
            Valor = "warning",
            Mensaje = "El correo o la contraseña no son válidos.",
            Data = null
        };

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_LoginUsuario", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@Correo", SqlDbType.NVarChar, 100).Value = correo;

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            if (!await reader.ReadAsync())
            {
                return respuesta;
            }

            respuesta.Data = new DtoUsuarioLogin
            {
                IdUsuario = Convert.ToInt32(reader["IdUsuario"]),
                IdRol = Convert.ToInt32(reader["IdRol"]),
                NombreRol = reader["NombreRol"]?.ToString() ?? string.Empty,
                Nombres = reader["Nombres"]?.ToString() ?? string.Empty,
                Apellidos = reader["Apellidos"]?.ToString() ?? string.Empty,
                NroCi = reader["NroCi"]?.ToString() ?? string.Empty,
                Correo = reader["Correo"]?.ToString() ?? string.Empty,
                PasswordHash = reader["PasswordHash"]?.ToString() ?? string.Empty,
                Activo = Convert.ToBoolean(reader["Activo"])
            };

            respuesta.Estado = true;
            respuesta.Valor = "success";
            respuesta.Mensaje = "Usuario encontrado correctamente.";
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en LoginUsuarioAsync: {ex.Message}");
            respuesta.Valor = "error";
            respuesta.Mensaje = "Ocurrió un error interno al consultar el usuario.";
        }

        return respuesta;
    }

    public async Task<Respuesta<List<DtoUsuarioListado>>> ListaUsuariosAsync()
    {
        var respuesta = new Respuesta<List<DtoUsuarioListado>>
        {
            Estado = false,
            Valor = "error",
            Mensaje = "No fue posible cargar los usuarios.",
            Data = []
        };

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ListaUsuarios", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            await con.OpenAsync();
            await using var reader = await cmd.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                respuesta.Data.Add(new DtoUsuarioListado
                {
                    IdUsuario = Convert.ToInt32(reader["IdUsuario"]),
                    IdRol = Convert.ToInt32(reader["IdRol"]),
                    NombreRol = reader["NombreRol"]?.ToString() ?? string.Empty,
                    Nombres = reader["Nombres"]?.ToString() ?? string.Empty,
                    Apellidos = reader["Apellidos"]?.ToString() ?? string.Empty,
                    NroCi = reader["NroCi"]?.ToString() ?? string.Empty,
                    Correo = reader["Correo"]?.ToString() ?? string.Empty,
                    Activo = Convert.ToBoolean(reader["Activo"]),
                    FechaCreacionLocal = reader["FechaCreacionLocal"]?.ToString() ?? string.Empty
                });
            }

            respuesta.Estado = true;
            respuesta.Valor = "success";
            respuesta.Mensaje = "Usuarios cargados correctamente.";
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en ListaUsuariosAsync: {ex.Message}");
            respuesta.Data = [];
        }

        return respuesta;
    }

    public async Task<Respuesta<int>> GuardarOrEditUsuarioAsync(DtoGuardarUsuario usuario)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_GuardarOrEditUsuarios", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdUsuario", SqlDbType.Int).Value = usuario.IdUsuario;
            cmd.Parameters.Add("@IdRol", SqlDbType.Int).Value = usuario.IdRol;
            cmd.Parameters.Add("@Nombres", SqlDbType.NVarChar, 50).Value = usuario.Nombres;
            cmd.Parameters.Add("@Apellidos", SqlDbType.NVarChar, 50).Value = usuario.Apellidos;
            cmd.Parameters.Add("@NroCi", SqlDbType.NVarChar, 20).Value = usuario.NroCi;
            cmd.Parameters.Add("@Correo", SqlDbType.NVarChar, 100).Value = usuario.Correo;
            cmd.Parameters.Add("@PasswordHash", SqlDbType.NVarChar, 255).Value =
                string.IsNullOrWhiteSpace(usuario.PasswordHash) ? (object)DBNull.Value : usuario.PasswordHash;
            cmd.Parameters.Add("@Activo", SqlDbType.Bit).Value = usuario.Activo;

            var resultado = new SqlParameter("@Resultado", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };
            cmd.Parameters.Add(resultado);

            await con.OpenAsync();
            await cmd.ExecuteNonQueryAsync();

            return CrearRespuestaOperacion(Convert.ToInt32(resultado.Value));
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en GuardarOrEditUsuarioAsync: {ex.Message}");
            return Respuesta<int>.Fail("Ocurrió un error interno al guardar el usuario.", "error", 0);
        }
    }

    public async Task<Respuesta<int>> CambiarPasswordUsuarioAsync(DtoCambiarPasswordUsuario usuario)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_CambiarPasswordUsuario", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdUsuario", SqlDbType.Int).Value = usuario.IdUsuario;
            cmd.Parameters.Add("@PasswordHash", SqlDbType.NVarChar, 255).Value = usuario.PasswordHash;

            var resultado = new SqlParameter("@Resultado", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };
            cmd.Parameters.Add(resultado);

            await con.OpenAsync();
            await cmd.ExecuteNonQueryAsync();

            int codigo = Convert.ToInt32(resultado.Value);
            return new Respuesta<int>
            {
                Estado = codigo == 1,
                Valor = codigo == 1 ? "success" : "error",
                Mensaje = codigo == 1
                    ? "Contraseña actualizada correctamente."
                    : "No fue posible actualizar la contraseña.",
                Data = codigo
            };
        }
        catch (Exception ex)
        {
            Debug.WriteLine($"Error en CambiarPasswordUsuarioAsync: {ex.Message}");
            return Respuesta<int>.Fail("Ocurrió un error interno al actualizar la contraseña.", "error", 0);
        }
    }

    public async Task<Respuesta<List<DtoControlAcceso>>> ListarControlAccesoAsync(
        DateTime? fechaInicio,
        DateTime? fechaFin,
        int idUsuario = 0)
    {
        var lista = new List<DtoControlAcceso>();

        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_ListarControlAcceso", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdUsuario", SqlDbType.Int).Value = idUsuario;
            cmd.Parameters.Add("@FechaInicio", SqlDbType.Date).Value =
                fechaInicio.HasValue ? (object)fechaInicio.Value : DBNull.Value;
            cmd.Parameters.Add("@FechaFin", SqlDbType.Date).Value =
                fechaFin.HasValue ? (object)fechaFin.Value : DBNull.Value;

            await con.OpenAsync();
            await using var dr = await cmd.ExecuteReaderAsync();

            while (await dr.ReadAsync())
            {
                lista.Add(new DtoControlAcceso
                {
                    IdAcceso = Convert.ToInt32(dr["IdAcceso"]),
                    IdUsuario = Convert.ToInt32(dr["IdUsuario"]),
                    Usuario = dr["Usuario"]?.ToString() ?? string.Empty,
                    NombreRol = dr["NombreRol"]?.ToString() ?? string.Empty,
                    FechaHoraLocal = dr["FechaHoraLocal"]?.ToString() ?? string.Empty,
                    DireccionIP = dr["DireccionIP"]?.ToString() ?? string.Empty,
                    Exitoso = Convert.ToBoolean(dr["Exitoso"])
                });
            }

            return Respuesta<List<DtoControlAcceso>>.Ok(lista, "Resultado exitoso");
        }
        catch (Exception ex)
        {
            return Respuesta<List<DtoControlAcceso>>.Fail("Error " + ex.Message, "error", []);
        }
    }

    public async Task RegistrarAccesoAsync(int idUsuario, string? direccionIP = null, bool exitoso = true)
    {
        try
        {
            await using var con = connectionFactory.CreateConnection();
            await using var cmd = new SqlCommand("usp_RegistrarAcceso", con)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.Add("@IdUsuario", SqlDbType.Int).Value = idUsuario;
            cmd.Parameters.Add("@DireccionIP", SqlDbType.NVarChar, 45).Value =
                string.IsNullOrWhiteSpace(direccionIP) ? (object)DBNull.Value : direccionIP.Trim();
            cmd.Parameters.Add("@Exitoso", SqlDbType.Bit).Value = exitoso;

            await con.OpenAsync();
            await cmd.ExecuteNonQueryAsync();
        }
        catch (Exception ex)
        {
            // No bloquea el login si falla la auditoría
            Debug.WriteLine($"Error en RegistrarAccesoAsync: {ex.Message}");
        }
    }

    private static Respuesta<int> CrearRespuestaOperacion(int resultado) => resultado switch
    {
        1 => Respuesta<int>.Fail("Ya existe un usuario con el mismo correo o número de CI.", "warning", resultado),
        2 => Respuesta<int>.Ok(resultado, "Usuario registrado correctamente."),
        3 => Respuesta<int>.Ok(resultado, "Usuario actualizado correctamente."),
        _ => Respuesta<int>.Fail("No fue posible guardar el usuario.", "error", resultado)
    };
}
