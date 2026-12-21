using System.Security.Claims;

namespace CapaWeb.Extensions;

public static class ClaimsPrincipalExtensions
{
    public static int GetIdUsuario(this ClaimsPrincipal user)
    {
        var valor = user.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(valor, out var id) ? id : 0;
    }

    public static int GetIdRol(this ClaimsPrincipal user)
    {
        var valor = user.FindFirstValue("IdRol");
        return int.TryParse(valor, out var idRol) ? idRol : 0;
    }

    public static string GetNombreCompleto(this ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.Name) ?? string.Empty;

    public static string GetCorreo(this ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.Email) ?? string.Empty;

    public static string GetNombreRol(this ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.Role) ?? string.Empty;

    public static string GetNroCi(this ClaimsPrincipal user) =>
        user.FindFirstValue("NroCi") ?? string.Empty;
}
