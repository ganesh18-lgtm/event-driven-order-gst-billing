using DotnetBilling.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DotnetBilling.Api.Middleware;

public sealed class IdempotencyMiddleware
{
    private readonly RequestDelegate _next;

    public IdempotencyMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context, BillingDbContext db)
    {
        if (!context.Request.Path.StartsWithSegments("/api/billing/process", StringComparison.OrdinalIgnoreCase) ||
            !HttpMethods.IsPost(context.Request.Method))
        {
            await _next(context);
            return;
        }

        if (!context.Request.Headers.TryGetValue("Idempotency-Key", out var keyValues) ||
            string.IsNullOrWhiteSpace(keyValues))
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsync("{\"error\":\"Idempotency-Key header is required\"}");
            return;
        }

        var idempotencyKey = keyValues.ToString().Trim();
        var cached = await db.IdempotencyKeys
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Key == idempotencyKey, context.RequestAborted);

        if (cached != null)
        {
            context.Response.StatusCode = cached.ResponseStatus;
            context.Response.ContentType = "application/json";
            context.Response.Headers["X-Idempotent-Replay"] = "true";
            await context.Response.WriteAsync(cached.ResponseBody);
            return;
        }

        context.Items["IdempotencyKey"] = idempotencyKey;
        await _next(context);
    }
}
