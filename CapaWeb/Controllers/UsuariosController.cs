using CapaApplication.DTOs;
using CapaApplication.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CapaWeb.Controllers;

[Authorize(Policy = "SoloAdmin")]
[ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
public class UsuariosController(UsuarioService usuarioService) : Controller
{
    public IActionResult Index()
    {
        return View();
    }

    [HttpGet]
    public async Task<IActionResult> ListaRoles()
    {
        var rpt = await usuarioService.ListaRolesAsync();
        return Ok(rpt);
    }

    [HttpGet]
    public async Task<IActionResult> ListaUsuarios()
    {
        var rpt = await usuarioService.ListaUsuariosAsync();
        return Ok(rpt);
    }

    [HttpPost]
    public async Task<IActionResult> GuardarOrEditUsuario([FromBody] DtoGuardarUsuario objeto)
    {
        var rpt = await usuarioService.GuardarOrEditUsuarioAsync(objeto);
        return Ok(rpt);
    }

    [HttpGet]
    public async Task<IActionResult> RestablecerClave(string? correo)
    {
        var rpt = await usuarioService.RestablecerClaveAsync(correo);
        return Ok(rpt);
    }

    [HttpGet]
    public IActionResult ControlAcceso()
    {
        return View();
    }

    [HttpPost]
    public async Task<IActionResult> ListarControlAcceso([FromBody] DtoFiltroRequest request)
    {
        var rpt = await usuarioService.ListarControlAccesoAsync(request);
        return Ok(rpt);
    }
}
