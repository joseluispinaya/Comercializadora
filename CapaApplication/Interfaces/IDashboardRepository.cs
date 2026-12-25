using CapaApplication.DTOs;
using CapaApplication.Responses;

namespace CapaApplication.Interfaces;

public interface IDashboardRepository
{
    Task<Respuesta<DtoDashboardResumen>> ObtenerResumenAsync();
}
