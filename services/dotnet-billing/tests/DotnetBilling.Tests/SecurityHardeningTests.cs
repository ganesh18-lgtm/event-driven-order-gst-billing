using System.Security.Cryptography;
using System.Text;
using DotnetBilling.Api.Controllers;
using DotnetBilling.Api.Middleware;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace DotnetBilling.Tests;

public class SecurityHardeningTests
{
    private const string Secret = "unit_test_hmac_secret_key_32_bytes_01";

    private static HmacAuthMiddleware CreateMiddleware(Action<bool> onNext)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Security:WebhookSecret"] = Secret
            })
            .Build();

        return new HmacAuthMiddleware(_ =>
        {
            onNext(true);
            return Task.CompletedTask;
        }, config);
    }

    [Fact]
    public async Task HmacMiddleware_RejectsMissingTimestampOrSignature()
    {
        var nextCalled = false;
        var middleware = CreateMiddleware(called => nextCalled = called);

        var ctx = new DefaultHttpContext();
        ctx.Request.Path = "/api/billing/process";
        ctx.Request.Method = "POST";
        ctx.Response.Body = new MemoryStream();

        await middleware.InvokeAsync(ctx);

        Assert.False(nextCalled);
        Assert.Equal(StatusCodes.Status401Unauthorized, ctx.Response.StatusCode);
    }

    [Fact]
    public async Task HmacMiddleware_RejectsExpiredTimestampReplay()
    {
        var nextCalled = false;
        var middleware = CreateMiddleware(called => nextCalled = called);

        var staleTs = (DateTimeOffset.UtcNow.ToUnixTimeSeconds() - 600).ToString();
        const string body = "{\"order_id\":\"abc\"}";
        var sig = Convert.ToHexString(
            HMACSHA256.HashData(Encoding.UTF8.GetBytes(Secret), Encoding.UTF8.GetBytes($"{staleTs}.{body}")))
            .ToLowerInvariant();

        var ctx = new DefaultHttpContext();
        ctx.Request.Path = "/api/billing/process";
        ctx.Request.Method = "POST";
        ctx.Request.Headers["X-Timestamp"] = staleTs;
        ctx.Request.Headers["X-Signature"] = sig;
        ctx.Request.Body = new MemoryStream(Encoding.UTF8.GetBytes(body));
        ctx.Response.Body = new MemoryStream();

        await middleware.InvokeAsync(ctx);

        Assert.False(nextCalled);
        Assert.Equal(StatusCodes.Status401Unauthorized, ctx.Response.StatusCode);
    }

    [Fact]
    public async Task HmacMiddleware_AcceptsFreshValidSignature()
    {
        var nextCalled = false;
        var middleware = CreateMiddleware(called => nextCalled = called);

        var freshTs = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
        const string body = "{\"order_id\":\"abc\"}";
        var sig = Convert.ToHexString(
            HMACSHA256.HashData(Encoding.UTF8.GetBytes(Secret), Encoding.UTF8.GetBytes($"{freshTs}.{body}")))
            .ToLowerInvariant();

        var ctx = new DefaultHttpContext();
        ctx.Request.Path = "/api/billing/process";
        ctx.Request.Method = "POST";
        ctx.Request.Headers["X-Timestamp"] = freshTs;
        ctx.Request.Headers["X-Signature"] = sig;
        ctx.Request.Body = new MemoryStream(Encoding.UTF8.GetBytes(body));
        ctx.Response.Body = new MemoryStream();

        await middleware.InvokeAsync(ctx);

        Assert.True(nextCalled);
        Assert.Equal(StatusCodes.Status200OK, ctx.Response.StatusCode);
    }

    [Theory]
    [InlineData("=CMD|'/C calc'!A0", "\"'=CMD|'/C calc'!A0\"")]
    [InlineData("+SUM(A1:A2)", "\"'+SUM(A1:A2)\"")]
    [InlineData("-1+1", "\"'-1+1\"")]
    [InlineData("@SUM(1,1)", "\"'@SUM(1,1)\"")]
    [InlineData("Acme \"Corp\"", "\"Acme \"\"Corp\"\"\"")]
    public void EscapeCsvCell_NeutralizesSpreadsheetFormulasAndQuotes(string input, string expected)
    {
        Assert.Equal(expected, BillingController.EscapeCsvCell(input));
    }
}
