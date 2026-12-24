using CapaApplication.DTOs;
using CapaApplication.Services;
using CapaWeb.Extensions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CapaWeb.Controllers;

[Authorize(Policy = "SoloAdmin")]
[ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
public class VentasController(VentaOroService ventaOroService) : Controller
{
    // VISTAS

    [HttpGet]
    public IActionResult Registrar() => View();

    [HttpGet]
    public IActionResult Pagos() => View();

    [HttpGet]
    public IActionResult Index() => View();

    [HttpGet]
    public IActionResult Reporte() => View();

    // =========================================================
    // ENDPOINTS JSON
    // =========================================================

    [HttpPost]
    public async Task<IActionResult> RegistrarVenta([FromBody] DtoRegistrarVentaOro objeto)
    {
        int idUsuario = User.GetIdUsuario();
        var rpt = await ventaOroService.RegistrarVentaAsync(objeto, idUsuario);
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> Listar([FromBody] DtoFiltroVentasRequest? request)
    {
        var rpt = await ventaOroService.ListarVentasAsync(request);
        return Ok(rpt);
    }

    [HttpGet]
    public async Task<IActionResult> ObtenerCompleta(int idVenta)
    {
        var rpt = await ventaOroService.ObtenerVentaCompletaAsync(idVenta);
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> RegistrarPago([FromBody] DtoRegistrarPagoVenta objeto)
    {
        int idUsuario = User.GetIdUsuario();
        var rpt = await ventaOroService.RegistrarPagoAsync(objeto, idUsuario);
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> AnularPago([FromBody] DtoAnularPagoVenta objeto)
    {
        var rpt = await ventaOroService.AnularPagoAsync(objeto);
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> AnularVenta([FromBody] DtoAnularVentaOro objeto)
    {
        var rpt = await ventaOroService.AnularVentaAsync(objeto);
        return Ok(rpt);
    }
}
