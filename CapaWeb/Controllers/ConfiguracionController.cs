using CapaApplication.DTOs;
using CapaApplication.Responses;
using CapaApplication.Services;
using CapaWeb.Extensions;
using CapaWeb.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CapaWeb.Controllers;

[Authorize]
[ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
public class ConfiguracionController(
    ConfiguracionService configuracionService,
    PrecioOroService precioOroService,
    IFileStorage fileStorage) : Controller
{
    private const long MaxLogoBytes = 2 * 1024 * 1024; // 2 MB

    // =========================================================
    // VISTAS (Solo Administrador)
    // =========================================================

    [HttpGet]
    [Authorize(Policy = "SoloAdmin")]
    public IActionResult Index() => View();

    [HttpGet]
    [Authorize(Policy = "SoloAdmin")]
    public IActionResult PrecioOro() => View();

    // =========================================================
    // ENDPOINTS: DATOS DE LA COMERCIALIZADORA
    // =========================================================

    // Accesible para Admin y Operador (encabezados y reportes PDF)
    [HttpGet]
    public async Task<IActionResult> Obtener()
    {
        var rpt = await configuracionService.ObtenerConfiguracionAsync();
        return Ok(rpt);
    }

    [HttpPost]
    [Authorize(Policy = "SoloAdmin")]
    public async Task<IActionResult> Guardar([FromForm] DtoGuardarConfiguracion objeto, IFormFile? archivoLogo)
    {
        objeto ??= new DtoGuardarConfiguracion();

        string? nuevoLogoUrl = null;
        string? logoAnterior = null;

        if (archivoLogo is { Length: > 0 })
        {
            if (archivoLogo.Length > MaxLogoBytes)
                return Ok(Respuesta<bool>.Fail("El logotipo no debe superar los 2 MB.", "warning", false));

            if (!fileStorage.EsExtensionValida(archivoLogo.FileName))
                return Ok(Respuesta<bool>.Fail("Formato de imagen no permitido. Use PNG, JPG, JPEG o WEBP.", "warning", false));

            var configActual = await configuracionService.ObtenerConfiguracionAsync();
            logoAnterior = configActual.Estado ? configActual.Data?.LogoUrl : null;

            await using var stream = archivoLogo.OpenReadStream();
            nuevoLogoUrl = await fileStorage.UploadStreamAsync(stream, archivoLogo.FileName);

            if (string.IsNullOrWhiteSpace(nuevoLogoUrl))
                return Ok(Respuesta<bool>.Fail("No fue posible guardar el logotipo en el servidor.", "error", false));

            objeto.LogoUrl = nuevoLogoUrl;
        }
        else
        {
            // El SP conserva el LogoUrl existente mediante COALESCE
            objeto.LogoUrl = null;
        }

        int idUsuario = User.GetIdUsuario();
        var rpt = await configuracionService.GuardarConfiguracionAsync(objeto, idUsuario);

        if (rpt.Estado)
        {
            if (!string.IsNullOrWhiteSpace(nuevoLogoUrl) && !string.IsNullOrWhiteSpace(logoAnterior))
            {
                fileStorage.DeleteFile(logoAnterior);
            }
        }
        else if (!string.IsNullOrWhiteSpace(nuevoLogoUrl))
        {
            // Limpiar el archivo recién creado si falló el guardado en BD
            fileStorage.DeleteFile(nuevoLogoUrl);
        }

        return Ok(rpt);
    }

    // =========================================================
    // ENDPOINTS: PRECIO DEL ORO
    // =========================================================

    // Accesible para Admin y Operador (usado en Compras de Oro y Dashboard)
    [HttpGet]
    public async Task<IActionResult> ObtenerPrecioVigente()
    {
        var rpt = await precioOroService.ObtenerPrecioOroVigenteAsync();
        return Ok(rpt);
    }

    [HttpPost]
    [Authorize(Policy = "SoloAdmin")]
    public async Task<IActionResult> RegistrarPrecio([FromBody] DtoRegistrarPrecioOro objeto)
    {
        int idUsuario = User.GetIdUsuario();
        var rpt = await precioOroService.RegistrarPrecioOroAsync(objeto, idUsuario);
        return Ok(rpt);
    }

    [HttpPost]
    [Authorize(Policy = "SoloAdmin")]
    public async Task<IActionResult> ListarHistorialPrecio([FromBody] DtoFiltroFechasRequest? request)
    {
        var rpt = await precioOroService.ListarHistorialPrecioOroAsync(request);
        return Ok(rpt);
    }
}
