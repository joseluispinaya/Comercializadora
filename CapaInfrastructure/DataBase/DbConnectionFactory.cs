using Microsoft.Data.SqlClient;

namespace CapaInfrastructure.DataBase;

public class DbConnectionFactory(string connectionString)
{
    private readonly string _connectionString = !string.IsNullOrWhiteSpace(connectionString)
        ? connectionString
        : throw new ArgumentException("La cadena de conexión no puede estar vacía.", nameof(connectionString));

    public SqlConnection CreateConnection() => new(_connectionString);
}
