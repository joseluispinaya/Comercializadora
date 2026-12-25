using CapaApplication.DTOs;
using CapaApplication.Interfaces;
using CapaApplication.Responses;

namespace CapaApplication.Services;

public class DashboardService(IDashboardRepository dashboardRepository)
{
    public async Task<Respuesta<DtoDashboardResumen>> ObtenerResumenAsync()
    {
        return await dashboardRepository.ObtenerResumenAsync();
    }
}
