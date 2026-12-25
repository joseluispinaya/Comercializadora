using CapaApplication.Interfaces;
using CapaInfrastructure.DataBase;
using CapaInfrastructure.Repositories;
using CapaInfrastructure.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace CapaInfrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("No se encontró la cadena de conexión 'DefaultConnection'.");

        services.AddSingleton(new DbConnectionFactory(connectionString));

        // Servicios transversales
        services.AddScoped<IPasswordHelper, PasswordHelper>();
        services.AddScoped<IUsuarioRepository, UsuarioRepository>();
        services.AddScoped<IConfiguracionRepository, ConfiguracionRepository>();
        services.AddScoped<IPrecioOroRepository, PrecioOroRepository>();
        services.AddScoped<IClienteRepository, ClienteRepository>();
        services.AddScoped<IEmpresaRepository, EmpresaRepository>();
        services.AddScoped<ICompraOroRepository, CompraOroRepository>();
        services.AddScoped<IPrestamoRepository, PrestamoRepository>();
        services.AddScoped<IVentaOroRepository, VentaOroRepository>();
        services.AddScoped<IDashboardRepository, DashboardRepository>();

        // Aquí registraremos los Repositorios a medida que los creemos:
        // services.AddScoped<IUsuarioRepository, UsuarioRepository>();
        // services.AddScoped<IPermisoRepository, PermisoRepository>();

        return services;
    }
}
