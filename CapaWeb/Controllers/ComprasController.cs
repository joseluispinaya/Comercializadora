using CapaApplication.DTOs;
using CapaApplication.Services;
using CapaWeb.Extensions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CapaWeb.Controllers;

[Authorize]
[ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
public class ComprasController(CompraOroService compraOroService) : Controller
{
    // VISTAS

    [HttpGet]
    public IActionResult Registrar() => View();

    [HttpGet]
    public IActionResult Index() => View();

    [HttpGet]
    public IActionResult Reporte() => View();

    // ENDPOINTS JSON

    [HttpPost]
    public async Task<IActionResult> RegistrarCompra([FromBody] DtoRegistrarCompraOro objeto)
    {
        int idUsuario = User.GetIdUsuario();
        var rpt = await compraOroService.RegistrarCompraAsync(objeto, idUsuario);
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> Listar([FromBody] DtoFiltroComprasRequest? request)
    {
        var rpt = await compraOroService.ListarComprasAsync(request);
        return Ok(rpt);
    }

    [HttpGet]
    public async Task<IActionResult> ObtenerPorId(int idCompra)
    {
        var rpt = await compraOroService.ObtenerCompraPorIdAsync(idCompra);
        return Ok(rpt);
    }

    [HttpPost]
    [Authorize(Policy = "SoloAdmin")]
    public async Task<IActionResult> Anular([FromBody] DtoAnularCompraOro objeto)
    {
        var rpt = await compraOroService.AnularCompraAsync(objeto);
        return Ok(rpt);
    }
}
