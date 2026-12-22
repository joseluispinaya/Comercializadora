using CapaApplication.DTOs;
using CapaApplication.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CapaWeb.Controllers;

[Authorize]
[ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
public class ClientesController(ClienteService clienteService) : Controller
{
    [HttpGet]
    public IActionResult Index() => View();

    [HttpPost]
    public async Task<IActionResult> ListarPaginado([FromBody] DtoPaginacionRequest? request)
    {
        var rpt = await clienteService.ListarPaginadoAsync(request);
        return Ok(rpt);
    }

    // Listo para Select2 en Compras de Oro y Préstamos
    [HttpGet]
    public async Task<IActionResult> Filtrar(string? busqueda)
    {
        var rpt = await clienteService.FiltrarAsync(busqueda);
        return Ok(rpt);
    }

    [HttpGet]
    public async Task<IActionResult> ObtenerPorCi(string? nroCi)
    {
        var rpt = await clienteService.ObtenerPorCiAsync(nroCi);
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> Guardar([FromBody] DtoGuardarCliente objeto)
    {
        var rpt = await clienteService.GuardarOrEditAsync(objeto);
        return Ok(rpt);
    }
}
