namespace CapaWeb.Models;

public class CambiarPasswordModel
{
    public string PasswordActual { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
}
