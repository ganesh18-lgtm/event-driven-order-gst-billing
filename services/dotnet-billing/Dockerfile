FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY DotnetBilling.sln ./
COPY src/DotnetBilling.Api/DotnetBilling.Api.csproj src/DotnetBilling.Api/
COPY tests/DotnetBilling.Tests/DotnetBilling.Tests.csproj tests/DotnetBilling.Tests/
RUN dotnet restore

COPY . .
RUN dotnet test --no-restore -c Release
RUN dotnet publish src/DotnetBilling.Api/DotnetBilling.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libfontconfig1 \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /app/storage/invoices

COPY --from=build /app/publish .

EXPOSE 8080
ENTRYPOINT ["dotnet", "DotnetBilling.Api.dll"]
