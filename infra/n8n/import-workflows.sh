#!/usr/bin/env bash
set -e

echo "Importing Mailpit SMTP credential and n8n workflows into gst-n8n-main..."
docker exec gst-n8n-main n8n import:credentials --input=/opt/n8n-workflows/credentials.json
docker exec gst-n8n-main n8n import:workflow --input=/opt/n8n-workflows/ops-error-handler.json
docker exec gst-n8n-main n8n import:workflow --input=/opt/n8n-workflows/order-processing.json
docker exec gst-n8n-main n8n import:workflow --input=/opt/n8n-workflows/inventory-sync.json
docker exec gst-n8n-main n8n publish:workflow --id=ops-error-handler-001
docker exec gst-n8n-main n8n publish:workflow --id=order-processing-001
docker exec gst-n8n-main n8n publish:workflow --id=inventory-sync-001
echo "n8n workflows imported and published!"
