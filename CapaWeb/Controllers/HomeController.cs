using CapaApplication.Services;
using CapaWeb.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Diagnostics;

namespace CapaWeb.Controllers;

[Authorize]
[ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
public class HomeController(DashboardService dashboardService) : Controller
{
    [HttpGet]
    public IActionResult Index() => View();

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
