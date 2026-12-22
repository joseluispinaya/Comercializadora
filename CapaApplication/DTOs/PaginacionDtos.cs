namespace CapaApplication.DTOs;

public class DtoPaginacionRequest
{
    public int Omitir { get; set; } = 0;
    public int TamanoPagina { get; set; } = 10;
    public string? Buscar { get; set; }
}

public class DtoPaginado<T>
{
    public int TotalRegistros { get; set; }
    public int TotalFiltrados { get; set; }
    public List<T> Registros { get; set; } = [];
}
