using CapaApplication.DTOs;
using CapaApplication.Responses;
using CapaApplication.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace CapaWeb.Controllers;

public class AuthController(AuthService authService) : Controller
{
    [HttpGet]
    [AllowAnonymous]
    public IActionResult Login(string? returnUrl = null)
    {
        if (User.Identity?.IsAuthenticated == true)
        {
            return RedirectToAction("Index", "Home");
        }

        ViewBag.ReturnUrl = returnUrl;
        return View();
    }

    [HttpPost]
    [AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] DtoLoginRequest request, [FromQuery] string? returnUrl = null)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
        var rpt = await authService.LoginAsync(request, ip);

        if (!rpt.Estado || rpt.Data is null)
        {
            return Ok(rpt);
        }

        var usuario = rpt.Data;

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, usuario.IdUsuario.ToString()),
            new(ClaimTypes.Name, usuario.NombreCompleto),
            new(ClaimTypes.Email, usuario.Correo),
            new(ClaimTypes.Role, usuario.NombreRol),
            new("IdRol", usuario.IdRol.ToString()),
            new("NroCi", usuario.NroCi)
        };

        var claimsIdentity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        var authProperties = new AuthenticationProperties
        {
            IsPersistent = request.Recordarme,
            ExpiresUtc = DateTimeOffset.UtcNow.AddHours(8),
            AllowRefresh = true
        };

        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(claimsIdentity),
            authProperties);

        var destino = (!string.IsNullOrWhiteSpace(returnUrl) && Url.IsLocalUrl(returnUrl))
            ? returnUrl
            : Url.Action("Index", "Home");

        return Ok(Respuesta<object>.Ok(
            new
            {
                RedirectUrl = destino,
                usuario.Nombres
            },
            "Sesión iniciada correctamente."));
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);

        return Ok(Respuesta<object>.Ok(
            new { RedirectUrl = Url.Action("Login", "Auth") },
            "Sesión cerrada correctamente."));
    }
}
