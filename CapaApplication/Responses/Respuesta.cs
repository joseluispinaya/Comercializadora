namespace CapaApplication.Responses;

public class Respuesta<T>
{
    public bool Estado { get; set; }
    public string? Valor { get; set; }
    public string? Mensaje { get; set; }
    public T? Data { get; set; }

    public static Respuesta<T> Ok(T? data, string mensaje = "Operación exitosa.", string valor = "success") =>
        new() { Estado = true, Valor = valor, Mensaje = mensaje, Data = data };

    public static Respuesta<T> Fail(string mensaje, string valor = "warning", T? data = default) =>
        new() { Estado = false, Valor = valor, Mensaje = mensaje, Data = data };
}
