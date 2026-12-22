using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;

namespace CapaApplication.Services;

public class EmpresaService(IEmpresaRepository empresaRepository)
{
    public async Task<Respuesta<bool>> GuardarOrEditAsync(DtoGuardarEmpresa empresa)
    {
        if (empresa is null)
            return Respuesta<bool>.Fail("No se recibieron los datos de la empresa.", "warning", false);

        empresa.RazonSocial = empresa.RazonSocial?.Trim() ?? string.Empty;
        empresa.Nit = string.IsNullOrWhiteSpace(empresa.Nit) ? null : empresa.Nit.Trim();
        empresa.ContactoNombre = string.IsNullOrWhiteSpace(empresa.ContactoNombre) ? null : empresa.ContactoNombre.Trim();
        empresa.Telefono = string.IsNullOrWhiteSpace(empresa.Telefono) ? null : empresa.Telefono.Trim();
        empresa.Direccion = string.IsNullOrWhiteSpace(empresa.Direccion) ? null : empresa.Direccion.Trim();

        if (string.IsNullOrWhiteSpace(empresa.RazonSocial))
            return Respuesta<bool>.Fail("La razón social de la empresa es obligatoria.", "warning", false);

        if (empresa.RazonSocial.Length > 150)
            return Respuesta<bool>.Fail("La razón social no puede superar los 150 caracteres.", "warning", false);

        if (empresa.Nit is not null && empresa.Nit.Length > 30)
            return Respuesta<bool>.Fail("El NIT no puede superar los 30 caracteres.", "warning", false);

        if (empresa.ContactoNombre is not null && empresa.ContactoNombre.Length > 100)
            return Respuesta<bool>.Fail("El nombre de contacto no puede superar los 100 caracteres.", "warning", false);

        if (empresa.Telefono is not null && empresa.Telefono.Length > 30)
            return Respuesta<bool>.Fail("El teléfono no puede superar los 30 caracteres.", "warning", false);

        if (empresa.Direccion is not null && empresa.Direccion.Length > 200)
            return Respuesta<bool>.Fail("La dirección no puede superar los 200 caracteres.", "warning", false);

        return await empresaRepository.GuardarOrEditAsync(empresa);
    }

    public Task<Respuesta<List<DtoEmpresa>>> ListarAsync(bool soloActivos = false) =>
        empresaRepository.ListarAsync(soloActivos);

    public Task<Respuesta<List<DtoEmpresa>>> FiltrarAsync(string? busqueda) =>
        empresaRepository.FiltrarAsync(busqueda?.Trim() ?? string.Empty);
}
