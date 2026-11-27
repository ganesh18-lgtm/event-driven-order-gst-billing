using System.IdentityModel.Tokens.Jwt;
using System.Text;
using DotnetBilling.Api.Data;
using DotnetBilling.Api.Middleware;
using DotnetBilling.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using QuestPDF.Infrastructure;

QuestPDF.Settings.License = LicenseType.Community;
JwtSecurityTokenHandler.DefaultMapInboundClaims = false;

var builder = WebApplication.CreateBuilder(args);

var connStr = builder.Configuration.GetConnectionString("BillingDb")
    ?? throw new InvalidOperationException("BillingDb connection string missing.");

builder.Services.AddDbContext<BillingDbContext>(options =>
    options.UseNpgsql(connStr));

builder.Services.AddScoped<IGstCalculatorService, GstCalculatorService>();
builder.Services.AddScoped<IInvoicePdfService, InvoicePdfService>();
builder.Services.AddScoped<IBillingService, BillingService>();

var jwtSecret = builder.Configuration["Security:JwtSecret"]
    ?? throw new InvalidOperationException("Security:JwtSecret missing.");
if (jwtSecret.Length < 32)
{
    throw new InvalidOperationException("Security:JwtSecret must be at least 32 characters.");
}
var jwtIssuer = builder.Configuration["Security:JwtIssuer"] ?? "gst-order-engine";
var jwtAudience = builder.Configuration["Security:JwtAudience"] ?? "gst-order-engine";

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtIssuer,
            ValidateAudience = true,
            ValidAudience = jwtAudience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(15),
            NameClaimType = "sub",
            RoleClaimType = "role"
        };
    });

builder.Services.AddAuthorization();
builder.Services.AddControllers();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<BillingDbContext>();
    await BillingSeeder.InitializeAndSeedAsync(db);
}

app.UseMiddleware<HmacAuthMiddleware>();
app.UseMiddleware<IdempotencyMiddleware>();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
