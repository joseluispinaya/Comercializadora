using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;

namespace CapaApplication.Services;

public class ConfiguracionService(IConfiguracionRepository configuracionRepository)
{
    public Task<Respuesta<DtoConfiguracion>> ObtenerConfiguracionAsync() =>
        configuracionRepository.ObtenerConfiguracionAsync();

    public async Task<Respuesta<bool>> GuardarConfiguracionAsync(DtoGuardarConfiguracion config, int idUsuario)
    {
        if (config is null)
            return Respuesta<bool>.Fail("No se recibieron los datos de configuración.", "warning", false);

        if (idUsuario <= 0)
            return Respuesta<bool>.Fail("Usuario no válido para actualizar la configuración.", "warning", false);

        config.NombreComercial = config.NombreComercial?.Trim() ?? string.Empty;
        config.Propietario = string.IsNullOrWhiteSpace(config.Propietario) ? null : config.Propietario.Trim();
        config.Nit = string.IsNullOrWhiteSpace(config.Nit) ? null : config.Nit.Trim();
        config.Telefono = string.IsNullOrWhiteSpace(config.Telefono) ? null : config.Telefono.Trim();
        config.Direccion = string.IsNullOrWhiteSpace(config.Direccion) ? null : config.Direccion.Trim();
        config.Ciudad = string.IsNullOrWhiteSpace(config.Ciudad) ? "Riberalta - Beni" : config.Ciudad.Trim();
        config.MonedaNombre = string.IsNullOrWhiteSpace(config.MonedaNombre) ? "Bolivianos" : config.MonedaNombre.Trim();
        config.MonedaSimbolo = string.IsNullOrWhiteSpace(config.MonedaSimbolo) ? "Bs" : config.MonedaSimbolo.Trim();
        config.LogoUrl = string.IsNullOrWhiteSpace(config.LogoUrl) ? null : config.LogoUrl.Trim();

        if (string.IsNullOrWhiteSpace(config.NombreComercial))
            return Respuesta<bool>.Fail("El nombre comercial es obligatorio.", "warning", false);

        if (config.NombreComercial.Length > 150)
            return Respuesta<bool>.Fail("El nombre comercial no puede superar los 150 caracteres.", "warning", false);

        return await configuracionRepository.GuardarConfiguracionAsync(config, idUsuario);
    }
}
