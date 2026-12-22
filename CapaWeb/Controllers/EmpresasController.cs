using CapaApplication.DTOs;
using CapaApplication.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CapaWeb.Controllers;

[Authorize]
[ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
public class EmpresasController(EmpresaService empresaService) : Controller
{
    [HttpGet]
    public IActionResult Index() => View();

    // Usar ?soloActivos=true desde combos de Ventas de Oro
    [HttpGet]
    public async Task<IActionResult> Listar(bool soloActivos = false)
    {
        var rpt = await empresaService.ListarAsync(soloActivos);
        return Ok(rpt);
    }

    // Listo para Select2 en Ventas de Oro
    [HttpGet]
    public async Task<IActionResult> Filtrar(string? busqueda)
    {
        var rpt = await empresaService.FiltrarAsync(busqueda);
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> Guardar([FromBody] DtoGuardarEmpresa objeto)
    {
        var rpt = await empresaService.GuardarOrEditAsync(objeto);
        return Ok(rpt);
    }
}
