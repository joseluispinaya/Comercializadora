using CapaApplication.DTOs;
using CapaApplication.Services;
using CapaWeb.Extensions;
using CapaWeb.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Diagnostics;

namespace CapaWeb.Controllers;

[Authorize]
[ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
public class HomeController(DashboardService dashboardService, UsuarioService usuarioService) : Controller
{
    [HttpGet]
    public IActionResult Index() => View();

    [HttpGet]
    public IActionResult Perfil() => View();

    [HttpGet]
    [Authorize(Policy = "SoloAdmin")]
    public IActionResult Dashboard() => View();

    [HttpGet]
    [Authorize(Policy = "SoloAdmin")]
    public async Task<IActionResult> ObtenerResumenDashboard()
    {
        var rpt = await dashboardService.ObtenerResumenAsync();
        return Ok(rpt);
    }

    [HttpGet]
    public async Task<IActionResult> ObtenerUsuario()
    {
        var correo = User.GetCorreo();
        var rpt = await usuarioService.ObtenerUsuarioAsync(correo);
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> CambiarClave([FromBody] CambiarPasswordModel objeto)
    {
        int idUsuario = User.GetIdUsuario();
        var correo = User.GetCorreo();

        DtoCambiarPasswordUsuario dtoUser = new()
        {
            IdUsuario = idUsuario,
            PasswordHash = objeto.PasswordHash,
        };

        var rpt = await usuarioService.CambiarPasswordUsuarioNewAsync(dtoUser, correo, objeto.PasswordActual);
        return Ok(rpt);
    }

    public IActionResult Privacy()
    {
        return View();
    }

    [HttpGet]
    public IActionResult AccesoDenegado()
    {
        return View();
    }

    [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
    public IActionResult Error()
    {
        return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
    }
}
