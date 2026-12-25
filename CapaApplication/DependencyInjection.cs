using CapaApplication.Services;
using Microsoft.Extensions.DependencyInjection;

namespace CapaApplication;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        // Aquí registraremos los Services a medida que los creemos:
        services.AddScoped<AuthService>();
        services.AddScoped<UsuarioService>();
        services.AddScoped<ConfiguracionService>();
        services.AddScoped<PrecioOroService>();
        services.AddScoped<ClienteService>();
        services.AddScoped<EmpresaService>();
        services.AddScoped<CompraOroService>();
        services.AddScoped<PrestamoService>();
        services.AddScoped<VentaOroService>();
        services.AddScoped<DashboardService>();
        return services;
    }
}
