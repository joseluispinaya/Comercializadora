namespace CapaWeb.Services;

public interface IFileStorage
{
    bool EsExtensionValida(string fileName);
    Task<string?> UploadStreamAsync(Stream stream, string fileName);
    Task<string?> UploadBase64Async(string base64Image, string extension = ".png");
    void DeleteFile(string? relativeUrl);
}
