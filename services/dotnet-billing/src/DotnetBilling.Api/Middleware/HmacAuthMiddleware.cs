using System.Security.Cryptography;
using System.Text;

namespace DotnetBilling.Api.Middleware;

public sealed class HmacAuthMiddleware
{
    private const long MaxClockSkewSeconds = 300;
    private const long MaxBodyBytes = 1_048_576;

    private readonly RequestDelegate _next;
    private readonly string _secret;

    public HmacAuthMiddleware(RequestDelegate next, IConfiguration config)
    {
        _next = next;
        _secret = config["Security:WebhookSecret"]
            ?? throw new InvalidOperationException("Security:WebhookSecret is not configured.");
        if (string.IsNullOrWhiteSpace(_secret) || _secret.Length < 16)
        {
            throw new InvalidOperationException("Security:WebhookSecret must be at least 16 characters.");
        }
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var isHmacRoute =
            context.Request.Path.StartsWithSegments("/api/billing/process", StringComparison.OrdinalIgnoreCase) ||
            context.Request.Path.StartsWithSegments("/api/billing/inventory/initialize", StringComparison.OrdinalIgnoreCase);

        if (!isHmacRoute)
        {
            await _next(context);
            return;
        }

        if (context.Request.ContentLength is > MaxBodyBytes)
        {
            context.Response.StatusCode = StatusCodes.Status413PayloadTooLarge;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsync("{\"error\":\"Payload too large\"}");
            return;
        }

        if (!context.Request.Headers.TryGetValue("X-Signature", out var signatureHeader) ||
            string.IsNullOrWhiteSpace(signatureHeader) ||
            !context.Request.Headers.TryGetValue("X-Timestamp", out var timestampHeader) ||
            string.IsNullOrWhiteSpace(timestampHeader))
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsync("{\"error\":\"Missing X-Signature or X-Timestamp header\"}");
            return;
        }

        var timestampText = timestampHeader.ToString().Trim();
        if (!long.TryParse(timestampText, out var unixTs))
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsync("{\"error\":\"Invalid X-Timestamp header\"}");
            return;
        }

        var nowUnix = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        if (Math.Abs(nowUnix - unixTs) > MaxClockSkewSeconds)
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsync("{\"error\":\"Request timestamp outside allowed replay window\"}");
            return;
        }

        context.Request.EnableBuffering();
        using var reader = new StreamReader(context.Request.Body, Encoding.UTF8, leaveOpen: true);
        var rawBody = await reader.ReadToEndAsync();
        context.Request.Body.Position = 0;

        if (Encoding.UTF8.GetByteCount(rawBody) > MaxBodyBytes)
        {
            context.Response.StatusCode = StatusCodes.Status413PayloadTooLarge;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsync("{\"error\":\"Payload too large\"}");
            return;
        }

        var keyBytes = Encoding.UTF8.GetBytes(_secret);
        var payloadBytes = Encoding.UTF8.GetBytes($"{timestampText}.{rawBody}");
        var computedHash = HMACSHA256.HashData(keyBytes, payloadBytes);
        var computedHex = Convert.ToHexString(computedHash).ToLowerInvariant();

        var providedBytes = Encoding.UTF8.GetBytes(signatureHeader.ToString().Trim().ToLowerInvariant());
        var expectedBytes = Encoding.UTF8.GetBytes(computedHex);

        if (providedBytes.Length != expectedBytes.Length ||
            !CryptographicOperations.FixedTimeEquals(expectedBytes, providedBytes))
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsync("{\"error\":\"Invalid HMAC signature\"}");
            return;
        }

        await _next(context);
    }
}
