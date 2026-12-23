using CapaApplication.DTOs;
using CapaApplication.Services;
using CapaWeb.Extensions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CapaWeb.Controllers;

[Authorize]
[ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
public class PrestamosController(PrestamoService prestamoService) : Controller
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

    // ENDPOINTS JSON

    [HttpPost]
    public async Task<IActionResult> RegistrarPrestamo([FromBody] DtoRegistrarPrestamo objeto)
    {
        int idUsuario = User.GetIdUsuario();
        var rpt = await prestamoService.RegistrarPrestamoAsync(objeto, idUsuario);
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> Listar([FromBody] DtoFiltroPrestamosRequest? request)
    {
        var rpt = await prestamoService.ListarPrestamosAsync(request);
        return Ok(rpt);
    }

    [HttpGet]
    public async Task<IActionResult> ObtenerCompleto(int idPrestamo)
    {
        var rpt = await prestamoService.ObtenerPrestamoCompletoAsync(idPrestamo);
        return Ok(rpt);
    }

    [HttpGet]
    public async Task<IActionResult> HistorialPorCliente(int idCliente)
    {
        var rpt = await prestamoService.HistorialPorClienteAsync(idCliente);
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> RegistrarPago([FromBody] DtoRegistrarPagoPrestamo objeto)
    {
        int idUsuario = User.GetIdUsuario();
        var rpt = await prestamoService.RegistrarPagoAsync(objeto, idUsuario);
        return Ok(rpt);
    }

    [HttpPost]
    [Authorize(Policy = "SoloAdmin")]
    public async Task<IActionResult> AnularPago([FromBody] DtoAnularPagoPrestamo objeto)
    {
        var rpt = await prestamoService.AnularPagoAsync(objeto);
        return Ok(rpt);
    }

    [HttpPost]
    [Authorize(Policy = "SoloAdmin")]
    public async Task<IActionResult> AnularPrestamo([FromBody] DtoAnularPrestamo objeto)
    {
        var rpt = await prestamoService.AnularPrestamoAsync(objeto);
        return Ok(rpt);
    }
}
