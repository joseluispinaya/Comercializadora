namespace CapaWeb.Services;

public class FileStorage(IWebHostEnvironment env) : IFileStorage
{
    private const string CarpetaLogos = "imagenLogo";
    private const string ImagenPorDefecto = "no-image.png";

    private static readonly HashSet<string> ExtensionesPermitidas = new(StringComparer.OrdinalIgnoreCase)
    {
        ".png", ".jpg", ".jpeg", ".webp"
    };

    public bool EsExtensionValida(string fileName)
    {
        var ext = Path.GetExtension(fileName);
        return !string.IsNullOrWhiteSpace(ext) && ExtensionesPermitidas.Contains(ext);
    }

    public async Task<string?> UploadStreamAsync(Stream stream, string fileName)
    {
        try
        {
            var ext = Path.GetExtension(fileName).ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(ext) || !ExtensionesPermitidas.Contains(ext))
                return null;

            var webRoot = string.IsNullOrWhiteSpace(env.WebRootPath)
                ? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot")
                : env.WebRootPath;

            var carpetaDestino = Path.Combine(webRoot, CarpetaLogos);
            Directory.CreateDirectory(carpetaDestino);

            var nombreGenerado = $"logo_{DateTime.UtcNow:yyyyMMddHHmmss}_{Guid.NewGuid():N}{ext}";
            var rutaFisica = Path.Combine(carpetaDestino, nombreGenerado);

            await using (var fileStream = new FileStream(rutaFisica, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                await stream.CopyToAsync(fileStream);
            }

            return File.Exists(rutaFisica) ? $"/{CarpetaLogos}/{nombreGenerado}" : null;
        }
        catch
        {
            return null;
        }
    }

    public async Task<string?> UploadBase64Async(string base64Image, string extension = ".png")
    {
        try
        {
            if (string.IsNullOrWhiteSpace(base64Image))
                return null;

            // Quitar prefijo "data:image/...;base64," si viene incluido
            var comaIdx = base64Image.IndexOf(',');
            var base64Limpio = comaIdx >= 0 ? base64Image[(comaIdx + 1)..] : base64Image;

            var bytes = Convert.FromBase64String(base64Limpio);
            await using var stream = new MemoryStream(bytes);
            return await UploadStreamAsync(stream, $"imagen{extension}");
        }
        catch
        {
            return null;
        }
    }

    public void DeleteFile(string? relativeUrl)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(relativeUrl))
                return;

            // Path.GetFileName evita saltos de directorio (path traversal)
            var nombreArchivo = Path.GetFileName(relativeUrl.Trim());
            if (string.IsNullOrWhiteSpace(nombreArchivo) ||
                string.Equals(nombreArchivo, ImagenPorDefecto, StringComparison.OrdinalIgnoreCase))
            {
                return;
            }

            var webRoot = string.IsNullOrWhiteSpace(env.WebRootPath)
                ? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot")
                : env.WebRootPath;

            var rutaFisica = Path.Combine(webRoot, CarpetaLogos, nombreArchivo);
            if (File.Exists(rutaFisica))
            {
                File.Delete(rutaFisica);
            }
        }
        catch
        {
            // No interrumpir el flujo principal si falla el borrado del archivo antiguo
        }
    }
}
