using Microsoft.Extensions.FileProviders;
using CapaApplication;
using CapaApplication.Responses;
using CapaInfrastructure;
using CapaWeb.Services;
using Microsoft.AspNetCore.Authentication.Cookies;
using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllersWithViews()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = null;
    });

// 2. Capas de Clean Architecture
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

builder.Services.AddScoped<IFileStorage, FileStorage>();

// 3. Autenticación por Cookies
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "OroComercializadora.Auth";
        options.LoginPath = "/Auth/Login";
        options.AccessDeniedPath = "/Home/AccesoDenegado";
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = true;
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;

        options.Events = new CookieAuthenticationEvents
        {
            OnRedirectToLogin = context =>
            {
                if (EsPeticionDatos(context.Request))
                {
                    context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    context.Response.ContentType = "application/json; charset=utf-8";
                    var resp = Respuesta<object>.Fail("Su sesión ha expirado. Inicie sesión nuevamente.", "warning");
                    return context.Response.WriteAsync(JsonSerializer.Serialize(resp));
                }

                context.Response.Redirect(context.RedirectUri);
                return Task.CompletedTask;
            },
            OnRedirectToAccessDenied = context =>
            {
                if (EsPeticionDatos(context.Request))
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    context.Response.ContentType = "application/json; charset=utf-8";
                    var resp = Respuesta<object>.Fail("No tiene permisos para realizar esta acción.", "warning");
                    return context.Response.WriteAsync(JsonSerializer.Serialize(resp));
                }

                context.Response.Redirect(context.RedirectUri);
                return Task.CompletedTask;
            }
        };
    });

// builder.Services.AddAuthorization();

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("SoloAdmin", policy => policy.RequireClaim("IdRol", "1"));

var app = builder.Build();

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
    app.UseHsts();
}

app.UseHttpsRedirection();

// Servir archivos subidos en tiempo de ejecución (logos de la comercializadora)
var webRoot = app.Environment.WebRootPath
    ?? Path.Combine(app.Environment.ContentRootPath, "wwwroot");
var rutaLogos = Path.Combine(webRoot, "imagenLogo");
Directory.CreateDirectory(rutaLogos);

app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(rutaLogos),
    RequestPath = "/imagenLogo"
});

app.UseRouting();

app.UseAuthentication();
app.UseAuthorization();

app.MapStaticAssets();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}")
    .WithStaticAssets();


app.Run();

// Detecta tanto $.ajax / DataTables (X-Requested-With) como fetch() (Accept sin text/html)
static bool EsPeticionDatos(HttpRequest request)
{
    if (request.Headers.XRequestedWith == "XMLHttpRequest")
        return true;

    var accept = request.Headers.Accept.ToString();
    return !accept.Contains("text/html", StringComparison.OrdinalIgnoreCase);
}
