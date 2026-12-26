using CapaApplication.DTOs;
using CapaApplication.Services;
using CapaWeb.Extensions;
using CapaWeb.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Diagnostics;
using System.Security.Claims;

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
        int idUsuario = User.GetIdUsuario();
        string correo = User.GetCorreo();

        var rpt = await usuarioService.ObtenerPerfilAsync(idUsuario, correo);
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> ActualizarPerfil([FromBody] DtoActualizarMiPerfil? objeto)
    {
        int idUsuario = User.GetIdUsuario();
        string correo = User.GetCorreo();

        var rpt = await usuarioService.ActualizarMiPerfilAsync(idUsuario, correo, objeto);

        // Refrescar el claim ClaimTypes.Name en la cookie conservando las propiedades originales (ej. Recordarme)
        if (rpt.Estado && rpt.Data is not null)
        {
            var authResult = await HttpContext.AuthenticateAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            if (authResult.Succeeded && authResult.Principal?.Identity is ClaimsIdentity identidadActual)
            {
                var nuevosClaims = identidadActual.Claims
                    .Where(c => c.Type != ClaimTypes.Name)
                    .Append(new Claim(ClaimTypes.Name, rpt.Data.NombreCompleto))
                    .ToList();

                var nuevaIdentidad = new ClaimsIdentity(nuevosClaims, CookieAuthenticationDefaults.AuthenticationScheme);

                await HttpContext.SignInAsync(
                    CookieAuthenticationDefaults.AuthenticationScheme,
                    new ClaimsPrincipal(nuevaIdentidad),
                    authResult.Properties);
            }
        }

        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> CambiarClave([FromBody] DtoCambiarMiPassword? objeto)
    {
        int idUsuario = User.GetIdUsuario();
        string correo = User.GetCorreo();

        var rpt = await usuarioService.CambiarMiPasswordAsync(idUsuario, correo, objeto);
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
