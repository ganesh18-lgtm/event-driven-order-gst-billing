$ErrorActionPreference = "Stop"
$BaseUrl = if ($env:BASE_URL) { $env:BASE_URL } else { "http://localhost:8080" }
$CustomerPassword = if ($env:CUSTOMER_PASSWORD) { $env:CUSTOMER_PASSWORD } else { throw "Set CUSTOMER_PASSWORD env var" }
$AdminPassword = if ($env:ADMIN_PASSWORD) { $env:ADMIN_PASSWORD } else { throw "Set ADMIN_PASSWORD env var" }

Write-Host "1. Logging in as Customer (priya@example.com)..."
$custBody = @{ email = "priya@example.com"; password = $CustomerPassword } | ConvertTo-Json -Compress
$custLogin = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/store/auth/login" -ContentType "application/json" -Body $custBody
$custToken = $custLogin.access_token

Write-Host "2. Stopping dotnet-billing container..."
docker compose stop dotnet-billing

Write-Host "3. Placing an order while .NET billing is down..."
$orderRes = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/store/orders" `
  -Headers @{ Authorization = "Bearer $custToken" } `
  -ContentType "application/json" `
  -Body '{"shipping_state_code":"33","items":[{"sku":"SKU-LAPTOP-001","quantity":1}]}'
$orderId = $orderRes.data.id
Write-Host "Order ID: $orderId — waiting 15s for n8n retries + ops-error-handler..."
Start-Sleep -Seconds 15

$orderCheck = Invoke-RestMethod -Method Get -Uri "$BaseUrl/api/store/orders/$orderId" -Headers @{ Authorization = "Bearer $custToken" }
Write-Host "Current status: $($orderCheck.data.status) (expected MANUAL_REVIEW)"

Write-Host "4. Restarting dotnet-billing container..."
docker compose start dotnet-billing
Start-Sleep -Seconds 5

Write-Host "5. Logging in as Admin and triggering Retry Billing..."
$adminBody = @{ email = "admin@gstengine.in"; password = $AdminPassword } | ConvertTo-Json -Compress
$adminLogin = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/store/auth/login" -ContentType "application/json" -Body $adminBody
$adminToken = $adminLogin.access_token

Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/store/admin/orders/$orderId/retry" -Headers @{ Authorization = "Bearer $adminToken" } | Out-Null
Start-Sleep -Seconds 6

$finalCheck = Invoke-RestMethod -Method Get -Uri "$BaseUrl/api/store/orders/$orderId" -Headers @{ Authorization = "Bearer $custToken" }
Write-Host "6. Final recovered order state: $($finalCheck.data.status) | Invoice: $($finalCheck.data.invoice_number)"
