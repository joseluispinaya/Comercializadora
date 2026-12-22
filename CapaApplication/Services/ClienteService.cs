using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;

namespace CapaApplication.Services;

public class ClienteService(IClienteRepository clienteRepository)
{
    public async Task<Respuesta<bool>> GuardarOrEditAsync(DtoGuardarCliente cliente)
    {
        if (cliente is null)
            return Respuesta<bool>.Fail("No se recibieron los datos del cliente.", "warning", false);

        cliente.NroCi = cliente.NroCi?.Trim() ?? string.Empty;
        cliente.Nombres = cliente.Nombres?.Trim() ?? string.Empty;
        cliente.Apellidos = cliente.Apellidos?.Trim() ?? string.Empty;
        cliente.Celular = string.IsNullOrWhiteSpace(cliente.Celular) ? null : cliente.Celular.Trim();
        cliente.Direccion = string.IsNullOrWhiteSpace(cliente.Direccion) ? null : cliente.Direccion.Trim();

        if (string.IsNullOrWhiteSpace(cliente.NroCi))
            return Respuesta<bool>.Fail("El número de CI es obligatorio.", "warning", false);

        if (cliente.NroCi.Length > 20)
            return Respuesta<bool>.Fail("El número de CI no puede superar los 20 caracteres.", "warning", false);

        if (string.IsNullOrWhiteSpace(cliente.Nombres))
            return Respuesta<bool>.Fail("El nombre del cliente es obligatorio.", "warning", false);

        if (cliente.Nombres.Length > 100)
            return Respuesta<bool>.Fail("Los nombres no pueden superar los 100 caracteres.", "warning", false);

        if (string.IsNullOrWhiteSpace(cliente.Apellidos))
            return Respuesta<bool>.Fail("Los apellidos del cliente son obligatorios.", "warning", false);

        if (cliente.Apellidos.Length > 100)
            return Respuesta<bool>.Fail("Los apellidos no pueden superar los 100 caracteres.", "warning", false);

        if (cliente.Celular is not null && cliente.Celular.Length > 20)
            return Respuesta<bool>.Fail("El celular no puede superar los 20 caracteres.", "warning", false);

        if (cliente.Direccion is not null && cliente.Direccion.Length > 200)
            return Respuesta<bool>.Fail("La dirección no puede superar los 200 caracteres.", "warning", false);

        return await clienteRepository.GuardarOrEditAsync(cliente);
    }

    public Task<Respuesta<DtoPaginado<DtoCliente>>> ListarPaginadoAsync(DtoPaginacionRequest? request)
    {
        request ??= new DtoPaginacionRequest();

        int omitir = Math.Max(0, request.Omitir);
        int tamanoPagina = request.TamanoPagina is < 1 or > 100 ? 10 : request.TamanoPagina;
        string? buscar = string.IsNullOrWhiteSpace(request.Buscar) ? null : request.Buscar.Trim();

        return clienteRepository.ListarPaginadoAsync(omitir, tamanoPagina, buscar);
    }

    public Task<Respuesta<List<DtoCliente>>> FiltrarAsync(string? busqueda) =>
        clienteRepository.FiltrarAsync(busqueda?.Trim() ?? string.Empty);

    public async Task<Respuesta<DtoCliente>> ObtenerPorCiAsync(string? nroCi)
    {
        if (string.IsNullOrWhiteSpace(nroCi))
            return Respuesta<DtoCliente>.Fail("Debe ingresar un número de CI para buscar.", "warning");

        return await clienteRepository.ObtenerPorCiAsync(nroCi.Trim());
    }
}
