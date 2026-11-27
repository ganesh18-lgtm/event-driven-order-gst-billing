<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\User;
use App\Models\UserAddress;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $adminPass = (string) env('SEED_ADMIN_PASSWORD', 'ChangeMeAdmin@123');
        $financePass = (string) env('SEED_FINANCE_PASSWORD', 'ChangeMeFinance@123');
        $customerPass = (string) env('SEED_CUSTOMER_PASSWORD', 'ChangeMeCustomer@123');

        User::updateOrCreate(
            ['email' => 'admin@gstengine.in'],
            [
                'name' => 'Arjun Ops Admin',
                'password_hash' => Hash::make($adminPass),
                'role' => 'ADMIN',
                'gstin' => '33AABCG1234F1Z5',
                'state_code' => '33',
            ]
        );

        User::updateOrCreate(
            ['email' => 'finance@gstengine.in'],
            [
                'name' => 'Meera Finance Controller',
                'password_hash' => Hash::make($financePass),
                'role' => 'FINANCE',
                'gstin' => '33AABCG1234F1Z5',
                'state_code' => '33',
            ]
        );

        $priya = User::updateOrCreate(
            ['email' => 'priya@example.com'],
            [
                'name' => 'Priya Sundaram (TN Intra-State)',
                'password_hash' => Hash::make($customerPass),
                'role' => 'CUSTOMER',
                'gstin' => '33AAACP1234A1Z2',
                'state_code' => '33',
            ]
        );

        $rohan = User::updateOrCreate(
            ['email' => 'rohan@example.com'],
            [
                'name' => 'Rohan Deshmukh (KA Inter-State)',
                'password_hash' => Hash::make($customerPass),
                'role' => 'CUSTOMER',
                'gstin' => '29AAACR5678B1Z9',
                'state_code' => '29',
            ]
        );

        if ($priya->addresses()->count() === 0) {
            UserAddress::create([
                'user_id' => $priya->id,
                'full_name' => 'Priya Sundaram',
                'phone' => '+91 98400 11223',
                'address_line1' => '18 Cathedral Road, Gopalapuram',
                'address_line2' => 'Near Stella Maris College',
                'city' => 'Chennai',
                'state_code' => '33',
                'pincode' => '600086',
                'is_default' => true,
            ]);
        }

        if ($rohan->addresses()->count() === 0) {
            UserAddress::create([
                'user_id' => $rohan->id,
                'full_name' => 'Rohan Deshmukh',
                'phone' => '+91 99001 44556',
                'address_line1' => '42 Indiranagar 100 Feet Road',
                'address_line2' => 'HAL 2nd Stage',
                'city' => 'Bengaluru',
                'state_code' => '29',
                'pincode' => '560038',
                'is_default' => true,
            ]);
        }

        $categories = [
            'docks' => Category::updateOrCreate(
                ['slug' => 'docks-and-displays'],
                ['name' => 'Docks & Displays', 'is_active' => true]
            ),
            'peripherals' => Category::updateOrCreate(
                ['slug' => 'keyboards-and-peripherals'],
                ['name' => 'Keyboards & Peripherals', 'is_active' => true]
            ),
            'networking' => Category::updateOrCreate(
                ['slug' => 'enterprise-networking'],
                ['name' => 'Enterprise Networking', 'is_active' => true]
            ),
            'supplies' => Category::updateOrCreate(
                ['slug' => 'cables-and-office-supplies'],
                ['name' => 'Cables & Office Supplies', 'is_active' => true]
            ),
        ];

        $products = [
            // === Docks & Displays (5) ===
            [
                'sku' => 'SKU-LAPTOP-001',
                'slug' => 'thinkpad-pro-usb-c-dock',
                'category_id' => $categories['docks']->id,
                'brand' => 'Lenovo Pro',
                'name' => 'ThinkPad Pro USB-C Dock',
                'short_description' => 'Triple 4K display docking station with 100W PD pass-through and Gigabit Ethernet.',
                'description' => 'Enterprise-grade USB-C Gen 2 docking station engineered for multi-monitor workstations. Features dual DisplayPort 1.4, HDMI 2.0, 5x USB-A, and PXE boot support.',
                'hsn_code' => '8471',
                'base_price' => '12999.00',
                'mrp' => '16499.00',
                'selling_price' => '12999.00',
                'gst_rate' => '18.00',
                'display_stock' => 25,
                'low_stock_threshold' => 5,
                'unit' => 'PCS',
                'weight_kg' => '0.68',
                'dimensions_json' => ['length' => 21, 'width' => 8, 'height' => 3],
                'attributes_json' => ['Ports' => '2x DP, 1x HDMI, 5x USB-A, RJ45', 'Power Delivery' => '100W USB-C', 'Warranty' => '3 Years Onsite'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => true,
                'accent' => '#4f46e5',
                'badge' => '100W DOCK',
                'shape' => 'dock',
            ],
            [
                'sku' => 'SKU-MONITOR-002',
                'slug' => 'ultrasharp-27-4k-display',
                'category_id' => $categories['docks']->id,
                'brand' => 'Dell UltraSharp',
                'name' => 'UltraSharp 27" 4K Display',
                'short_description' => 'IPS Black 4K UHD monitor with 98% DCI-P3 color accuracy and USB-C hub.',
                'description' => 'Factory-calibrated 27-inch 3840x2160 IPS Black panel offering 2000:1 contrast ratio, 90W USB-C single-cable power, and ergonomic height-adjustable stand.',
                'hsn_code' => '8528',
                'base_price' => '34999.00',
                'mrp' => '44999.00',
                'selling_price' => '34999.00',
                'gst_rate' => '28.00',
                'display_stock' => 15,
                'low_stock_threshold' => 5,
                'unit' => 'PCS',
                'weight_kg' => '6.40',
                'dimensions_json' => ['length' => 61, 'width' => 18, 'height' => 53],
                'attributes_json' => ['Resolution' => '3840 x 2160 (4K UHD)', 'Panel' => 'IPS Black 60Hz', 'Color Gamut' => '98% DCI-P3'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => true,
                'accent' => '#0284c7',
                'badge' => '4K UHD',
                'shape' => 'monitor',
            ],
            [
                'sku' => 'SKU-MONITOR-007',
                'slug' => 'proart-34-ultrawide-curved',
                'category_id' => $categories['docks']->id,
                'brand' => 'ASUS ProArt',
                'name' => 'ProArt 34" UWQHD Curved Monitor',
                'short_description' => '100Hz curved creator display with Delta E < 2 factory calibration and Thunderbolt 4.',
                'description' => '34-inch 3440x1440 ultrawide monitor with integrated KVM switch, 96W power delivery, and VESA DisplayHDR 400 certification.',
                'hsn_code' => '8528',
                'base_price' => '52999.00',
                'mrp' => '64999.00',
                'selling_price' => '52999.00',
                'gst_rate' => '28.00',
                'display_stock' => 12,
                'low_stock_threshold' => 3,
                'unit' => 'PCS',
                'weight_kg' => '8.20',
                'dimensions_json' => ['length' => 81, 'width' => 24, 'height' => 49],
                'attributes_json' => ['Resolution' => '3440 x 1440 UWQHD', 'Refresh Rate' => '100Hz', 'Connectivity' => 'Thunderbolt 4 + HDMI'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#2563eb',
                'badge' => '34" CURVED',
                'shape' => 'monitor',
            ],
            [
                'sku' => 'SKU-DOCK-008',
                'slug' => 'caldigit-ts4-thunderbolt-4-hub',
                'category_id' => $categories['docks']->id,
                'brand' => 'CalDigit',
                'name' => 'TS4 Thunderbolt 4 Pro Station',
                'short_description' => '18-port Thunderbolt 4 workstation hub with 2.5GbE, UHS-II SD, and 98W charging.',
                'description' => 'Flagship single-cable studio dock delivering 40Gbps throughput, dual 6K monitor support on macOS/Windows, and front-facing UHS-II card readers.',
                'hsn_code' => '8471',
                'base_price' => '26499.00',
                'mrp' => '31999.00',
                'selling_price' => '26499.00',
                'gst_rate' => '18.00',
                'display_stock' => 18,
                'low_stock_threshold' => 4,
                'unit' => 'PCS',
                'weight_kg' => '0.64',
                'dimensions_json' => ['length' => 14, 'width' => 11, 'height' => 4],
                'attributes_json' => ['Ports' => '18 Total Ports', 'Ethernet' => '2.5 Gigabit', 'Host Charging' => '98W'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => true,
                'accent' => '#4338ca',
                'badge' => '18 PORTS',
                'shape' => 'dock',
            ],
            [
                'sku' => 'SKU-STAND-009',
                'slug' => 'ergotron-dual-monitor-gas-arm',
                'category_id' => $categories['docks']->id,
                'brand' => 'Ergotron',
                'name' => 'Dual Monitor Gas-Spring Desk Arm',
                'short_description' => 'Heavy-duty articulated aluminum dual VESA mount supporting up to 32" displays.',
                'description' => 'Precision pneumatic arm system with integrated cable channels, 360-degree portrait/landscape rotation, and C-clamp or grommet installation.',
                'hsn_code' => '8302',
                'base_price' => '8999.00',
                'mrp' => '11499.00',
                'selling_price' => '8999.00',
                'gst_rate' => '18.00',
                'display_stock' => 30,
                'low_stock_threshold' => 5,
                'unit' => 'SET',
                'weight_kg' => '4.30',
                'dimensions_json' => ['length' => 45, 'width' => 28, 'height' => 14],
                'attributes_json' => ['VESA Support' => '75x75 / 100x100 mm', 'Max Load' => '9 kg per arm', 'Material' => 'Die-Cast Aluminum'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#0ea5e9',
                'badge' => 'DUAL VESA',
                'shape' => 'monitor',
            ],

            // === Keyboards & Peripherals (5) ===
            [
                'sku' => 'SKU-KEYBOARD-003',
                'slug' => 'keychron-q1-mechanical-keyboard',
                'category_id' => $categories['peripherals']->id,
                'brand' => 'Keychron',
                'name' => 'Keychron Q1 Mechanical Keyboard',
                'short_description' => 'CNC aluminum 75% hot-swappable QMK/VIA mechanical keyboard.',
                'description' => 'Full CNC machined 6063 aluminum body with double-gasket mount, pre-lubed tactile switches, PBT keycaps, and Mac/Windows switch.',
                'hsn_code' => '8471',
                'base_price' => '7499.00',
                'mrp' => '9999.00',
                'selling_price' => '7499.00',
                'gst_rate' => '18.00',
                'display_stock' => 40,
                'low_stock_threshold' => 8,
                'unit' => 'PCS',
                'weight_kg' => '1.65',
                'dimensions_json' => ['length' => 33, 'width' => 14, 'height' => 4],
                'attributes_json' => ['Layout' => '75% Compact', 'Chassis' => 'CNC Aluminum', 'Firmware' => 'QMK / VIA Open Source'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => true,
                'accent' => '#7c3aed',
                'badge' => 'QMK/VIA',
                'shape' => 'keyboard',
            ],
            [
                'sku' => 'SKU-MOUSE-010',
                'slug' => 'logitech-mx-master-3s-business',
                'category_id' => $categories['peripherals']->id,
                'brand' => 'Logitech',
                'name' => 'MX Master 3S Wireless Business Mouse',
                'short_description' => '8000 DPI quiet-click MagSpeed electromagnetic scroll mouse with Logi Bolt.',
                'description' => 'Ergonomic productivity mouse tracking on glass, featuring Logi Bolt secure wireless receiver, multi-device Flow switching, and USB-C fast charging.',
                'hsn_code' => '8471',
                'base_price' => '8499.00',
                'mrp' => '10995.00',
                'selling_price' => '8499.00',
                'gst_rate' => '18.00',
                'display_stock' => 55,
                'low_stock_threshold' => 10,
                'unit' => 'PCS',
                'weight_kg' => '0.14',
                'dimensions_json' => ['length' => 12, 'width' => 8, 'height' => 5],
                'attributes_json' => ['Sensor' => '8000 DPI Darkfield', 'Battery' => '70 Days USB-C', 'Pairing' => 'Bluetooth + Logi Bolt'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => true,
                'accent' => '#6366f1',
                'badge' => '8000 DPI',
                'shape' => 'mouse',
            ],
            [
                'sku' => 'SKU-CAM-011',
                'slug' => 'brio-4k-pro-conference-webcam',
                'category_id' => $categories['peripherals']->id,
                'brand' => 'Logitech',
                'name' => 'Brio 4K Ultra HD Pro Webcam',
                'short_description' => '4K HDR enterprise webcam with Windows Hello IR and dual beamforming mics.',
                'description' => 'Certified for Microsoft Teams and Zoom with RightLight 3 HDR adjustment, adjustable 65/78/90-degree field of view, and privacy shutter.',
                'hsn_code' => '8525',
                'base_price' => '14999.00',
                'mrp' => '18995.00',
                'selling_price' => '14999.00',
                'gst_rate' => '18.00',
                'display_stock' => 22,
                'low_stock_threshold' => 5,
                'unit' => 'PCS',
                'weight_kg' => '0.24',
                'dimensions_json' => ['length' => 10, 'width' => 3, 'height' => 3],
                'attributes_json' => ['Video' => '4K @ 30fps / 1080p @ 60fps', 'Auth' => 'Windows Hello IR', 'Interface' => 'USB-C 3.0'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#8b5cf6',
                'badge' => '4K HDR',
                'shape' => 'webcam',
            ],
            [
                'sku' => 'SKU-HEADSET-012',
                'slug' => 'jabra-evolve2-65-anc-headset',
                'category_id' => $categories['peripherals']->id,
                'brand' => 'Jabra',
                'name' => 'Evolve2 65 Wireless ANC Headset',
                'short_description' => '37-hour battery Bluetooth enterprise headset with busylight & charging stand.',
                'description' => 'Engineered for open offices with 3-microphone call clarity, memory-foam leatherette cushions, and UC-certified USB-C dongle.',
                'hsn_code' => '8518',
                'base_price' => '17499.00',
                'mrp' => '22500.00',
                'selling_price' => '17499.00',
                'gst_rate' => '18.00',
                'display_stock' => 28,
                'low_stock_threshold' => 5,
                'unit' => 'PCS',
                'weight_kg' => '0.18',
                'dimensions_json' => ['length' => 19, 'width' => 16, 'height' => 6],
                'attributes_json' => ['Battery Life' => '37 Hours', 'Drivers' => '40mm Leak-Tolerant', 'Range' => '30m Wireless'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#a855f7',
                'badge' => 'UC ANC',
                'shape' => 'headset',
            ],
            [
                'sku' => 'SKU-KEYPAD-013',
                'slug' => 'keychron-k5-pro-low-profile-full',
                'category_id' => $categories['peripherals']->id,
                'brand' => 'Keychron',
                'name' => 'Keychron K5 Pro Full-Size Wireless',
                'short_description' => 'Ultra-slim 108-key full-size mechanical keyboard with dedicated numpad for finance teams.',
                'description' => 'Built for accounting and GST data entry teams requiring a full numpad in a slim anodized aluminum frame with Bluetooth 5.1 multi-host pairing.',
                'hsn_code' => '8471',
                'base_price' => '8999.00',
                'mrp' => '11499.00',
                'selling_price' => '8999.00',
                'gst_rate' => '18.00',
                'display_stock' => 32,
                'low_stock_threshold' => 6,
                'unit' => 'PCS',
                'weight_kg' => '0.72',
                'dimensions_json' => ['length' => 42, 'width' => 12, 'height' => 2],
                'attributes_json' => ['Layout' => '100% Full Size + Numpad', 'Switches' => 'Low-Profile Gateron Brown', 'Wireless' => 'Bluetooth 5.1 + USB-C'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#9333ea',
                'badge' => '108 KEYS',
                'shape' => 'keyboard',
            ],

            // === Enterprise Networking (5) ===
            [
                'sku' => 'SKU-ROUTER-004',
                'slug' => 'enterprise-wifi-6e-gateway',
                'category_id' => $categories['networking']->id,
                'brand' => 'Ubiquiti UniFi',
                'name' => 'Enterprise Wi-Fi 6E Gateway',
                'short_description' => 'Tri-band 6GHz Wi-Fi 6E access gateway with dual 10G SFP+ uplinks.',
                'description' => 'High-density enterprise gateway built for 500+ concurrent clients with dedicated 6GHz spectrum, stateful firewall inspection, and VLAN segmentation.',
                'hsn_code' => '8517',
                'base_price' => '15999.00',
                'mrp' => '19999.00',
                'selling_price' => '15999.00',
                'gst_rate' => '18.00',
                'display_stock' => 10,
                'low_stock_threshold' => 5,
                'unit' => 'PCS',
                'weight_kg' => '1.25',
                'dimensions_json' => ['length' => 24, 'width' => 24, 'height' => 5],
                'attributes_json' => ['Wi-Fi Standard' => '802.11ax (Wi-Fi 6E)', 'Uplinks' => '2x 10G SFP+, 1x 2.5G RJ45', 'Max Clients' => '500+'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => true,
                'accent' => '#059669',
                'badge' => 'Wi-Fi 6E',
                'shape' => 'router',
            ],
            [
                'sku' => 'SKU-SWITCH-014',
                'slug' => 'unifi-pro-24-poe-switch',
                'category_id' => $categories['networking']->id,
                'brand' => 'Ubiquiti UniFi',
                'name' => 'UniFi Pro 24-Port PoE+ Switch',
                'short_description' => 'Layer-3 rackmount Gigabit switch with 400W PoE budget and 2x 10G SFP+.',
                'description' => 'Quiet 1U managed Layer-3 switch powering IP cameras, VoIP phones, and Wi-Fi 6E access points with 1.3-inch LCM status touchscreen.',
                'hsn_code' => '8517',
                'base_price' => '39999.00',
                'mrp' => '48500.00',
                'selling_price' => '39999.00',
                'gst_rate' => '18.00',
                'display_stock' => 14,
                'low_stock_threshold' => 3,
                'unit' => 'PCS',
                'weight_kg' => '4.30',
                'dimensions_json' => ['length' => 44, 'width' => 28, 'height' => 4],
                'attributes_json' => ['Ports' => '24x GbE (16 PoE+, 8 PoE++)', 'SFP+' => '2x 10G Uplinks', 'PoE Budget' => '400W'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => true,
                'accent' => '#10b981',
                'badge' => '24P POE+',
                'shape' => 'switch',
            ],
            [
                'sku' => 'SKU-AP-015',
                'slug' => 'aruba-instant-on-ap25-wifi6',
                'category_id' => $categories['networking']->id,
                'brand' => 'HPE Aruba',
                'name' => 'Aruba Instant On AP25 Access Point',
                'short_description' => '4x4 MIMO Wi-Fi 6 ceiling access point with 2.5GbE PoE uplink.',
                'description' => 'Designed for high-bandwidth offices and retail stores, offering 5.3 Gbps aggregate wireless throughput and cloud zero-touch provisioning.',
                'hsn_code' => '8517',
                'base_price' => '18999.00',
                'mrp' => '23499.00',
                'selling_price' => '18999.00',
                'gst_rate' => '18.00',
                'display_stock' => 20,
                'low_stock_threshold' => 4,
                'unit' => 'PCS',
                'weight_kg' => '0.85',
                'dimensions_json' => ['length' => 20, 'width' => 20, 'height' => 4],
                'attributes_json' => ['Throughput' => '5.3 Gbps Aggregate', 'MIMO' => '4x4:4 5GHz', 'Uplink' => '2.5GbE PoE'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#0d9488',
                'badge' => '5.3 GBPS',
                'shape' => 'router',
            ],
            [
                'sku' => 'SKU-FIREWALL-016',
                'slug' => 'mikrotik-rb5009-10g-firewall',
                'category_id' => $categories['networking']->id,
                'brand' => 'MikroTik',
                'name' => 'RB5009UG+S+IN 10G Edge Router',
                'short_description' => 'Quad-core ARM64 heavy-duty WireGuard/IPsec VPN & multi-WAN router.',
                'description' => 'Compact industrial-grade edge router featuring 10G SFP+, 2.5G Ethernet, 7x Gigabit ports, and passive aluminum heatsink cooling.',
                'hsn_code' => '8517',
                'base_price' => '19499.00',
                'mrp' => '23999.00',
                'selling_price' => '19499.00',
                'gst_rate' => '18.00',
                'display_stock' => 16,
                'low_stock_threshold' => 4,
                'unit' => 'PCS',
                'weight_kg' => '1.10',
                'dimensions_json' => ['length' => 22, 'width' => 12, 'height' => 3],
                'attributes_json' => ['CPU' => 'Quad-Core 1.4 GHz ARM64', 'RAM' => '1 GB DDR4', 'Ports' => '10G SFP+ & 2.5GbE'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#047857',
                'badge' => '10G EDGE',
                'shape' => 'switch',
            ],
            [
                'sku' => 'SKU-SFP-017',
                'slug' => 'cisco-10g-sfp-sr-transceiver-pair',
                'category_id' => $categories['networking']->id,
                'brand' => 'Cisco',
                'name' => '10GBASE-SR SFP+ Fiber Module (2-Pack)',
                'short_description' => '850nm multimode OM3/OM4 10G optical transceivers up to 300m link distance.',
                'description' => 'Hot-swappable SFP+ optical transceiver pair with DDM diagnostics for rack-to-rack fiber uplinks across switches and servers.',
                'hsn_code' => '8517',
                'base_price' => '3499.00',
                'mrp' => '4999.00',
                'selling_price' => '3499.00',
                'gst_rate' => '18.00',
                'display_stock' => 45,
                'low_stock_threshold' => 8,
                'unit' => 'SET',
                'weight_kg' => '0.10',
                'dimensions_json' => ['length' => 7, 'width' => 4, 'height' => 2],
                'attributes_json' => ['Data Rate' => '10 Gbps', 'Wavelength' => '850 nm LC Duplex', 'Reach' => '300m on OM3'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#14b8a6',
                'badge' => '10G SFP+',
                'shape' => 'dock',
            ],

            // === Cables & Office Supplies (5) ===
            [
                'sku' => 'SKU-CABLE-005',
                'slug' => 'braided-thunderbolt-4-cable-2m',
                'category_id' => $categories['supplies']->id,
                'brand' => 'Anker Pro',
                'name' => 'Braided Thunderbolt 4 Cable (2m)',
                'short_description' => '40Gbps data transfer, 240W EPR charging, and 8K display support.',
                'description' => 'Intel-certified active braided Thunderbolt 4 cable supporting 40Gbps bandwidth, dual 4K displays, and up to 240W USB-C Power Delivery.',
                'hsn_code' => '8544',
                'base_price' => '1499.00',
                'mrp' => '2199.00',
                'selling_price' => '1499.00',
                'gst_rate' => '12.00',
                'display_stock' => 100,
                'low_stock_threshold' => 15,
                'unit' => 'PCS',
                'weight_kg' => '0.12',
                'dimensions_json' => ['length' => 200, 'width' => 1, 'height' => 1],
                'attributes_json' => ['Bandwidth' => '40 Gbps', 'Power' => '240W PD 3.1', 'Length' => '2 Meters'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#d97706',
                'badge' => '40Gbps',
                'shape' => 'cable',
            ],
            [
                'sku' => 'SKU-PAPER-006',
                'slug' => 'thermal-gst-receipt-rolls-10-pack',
                'category_id' => $categories['supplies']->id,
                'brand' => 'BharatCore Paper',
                'name' => 'Thermal GST Receipt Rolls (10 Pack)',
                'short_description' => 'BPA-free 80mm x 50m high-contrast POS thermal billing rolls.',
                'description' => 'Lint-free 58 GSM thermal receipt paper engineered for GST POS printers. Crisp dark print retention up to 5 years for accounting audits.',
                'hsn_code' => '4802',
                'base_price' => '599.00',
                'mrp' => '799.00',
                'selling_price' => '599.00',
                'gst_rate' => '5.00',
                'display_stock' => 200,
                'low_stock_threshold' => 20,
                'unit' => 'BOX',
                'weight_kg' => '1.80',
                'dimensions_json' => ['length' => 25, 'width' => 16, 'height' => 8],
                'attributes_json' => ['Roll Width' => '80 mm', 'Pack Size' => '10 Rolls', 'GSM' => '58 GSM BPA-Free'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#475569',
                'badge' => '5% GST',
                'shape' => 'paper',
            ],
            [
                'sku' => 'SKU-CABLE-018',
                'slug' => 'cat6a-shielded-patch-cord-bundle',
                'category_id' => $categories['supplies']->id,
                'brand' => 'Belkin Enterprise',
                'name' => 'Cat6A Shielded Ethernet Bundle (5x 3m)',
                'short_description' => '10Gbps S/FTP pure copper snagless patch cables for server racks.',
                'description' => '26AWG pure bare copper Cat6A S/FTP cables tested to 500MHz for clean 10GbE and PoE++ rack interconnects.',
                'hsn_code' => '8544',
                'base_price' => '1899.00',
                'mrp' => '2499.00',
                'selling_price' => '1899.00',
                'gst_rate' => '12.00',
                'display_stock' => 75,
                'low_stock_threshold' => 10,
                'unit' => 'SET',
                'weight_kg' => '0.65',
                'dimensions_json' => ['length' => 24, 'width' => 18, 'height' => 6],
                'attributes_json' => ['Category' => 'Cat6A S/FTP 10G', 'Pack' => '5 Cables × 3m', 'Conductor' => '100% Bare Copper'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#ea580c',
                'badge' => 'CAT6A 5PK',
                'shape' => 'cable',
            ],
            [
                'sku' => 'SKU-POWER-019',
                'slug' => 'apc-8-outlet-surge-pdu-strip',
                'category_id' => $categories['supplies']->id,
                'brand' => 'APC Schneider',
                'name' => '8-Outlet Heavy Duty Surge Protector',
                'short_description' => '2700-Joule surge & spike arrestor with master breaker and 2m cord.',
                'description' => 'Protects workstations, monitors, and POS terminals from grid spikes with EMI/RFI noise filtering and fire-retardant housing.',
                'hsn_code' => '8536',
                'base_price' => '2299.00',
                'mrp' => '2999.00',
                'selling_price' => '2299.00',
                'gst_rate' => '18.00',
                'display_stock' => 60,
                'low_stock_threshold' => 10,
                'unit' => 'PCS',
                'weight_kg' => '0.92',
                'dimensions_json' => ['length' => 38, 'width' => 11, 'height' => 5],
                'attributes_json' => ['Outlets' => '8 Indian 6A Sockets', 'Protection' => '2700 Joules', 'Cable' => '2m Heavy Duty'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#b45309',
                'badge' => '2700J SURGE',
                'shape' => 'dock',
            ],
            [
                'sku' => 'SKU-PAPER-020',
                'slug' => 'a4-gst-laser-invoice-paper-ream',
                'category_id' => $categories['supplies']->id,
                'brand' => 'BharatCore Paper',
                'name' => 'A4 80GSM Laser Invoice Paper (5 Reams)',
                'short_description' => '2500 sheets bright white archival A4 office paper for GST billing.',
                'description' => 'High-opacity 98 CIE whiteness A4 paper engineered for duplex laser printing without paper jams.',
                'hsn_code' => '4802',
                'base_price' => '1399.00',
                'mrp' => '1750.00',
                'selling_price' => '1399.00',
                'gst_rate' => '5.00',
                'display_stock' => 90,
                'low_stock_threshold' => 15,
                'unit' => 'BOX',
                'weight_kg' => '12.50',
                'dimensions_json' => ['length' => 31, 'width' => 22, 'height' => 26],
                'attributes_json' => ['Weight' => '80 GSM', 'Sheets' => '2500 Sheets (5×500)', 'Brightness' => '98 CIE'],
                'is_active' => true,
                'status' => 'ACTIVE',
                'is_featured' => false,
                'accent' => '#64748b',
                'badge' => '2500 SHEETS',
                'shape' => 'paper',
            ],
        ];

        foreach ($products as $p) {
            $accent = $p['accent'];
            $badge = $p['badge'];
            $shape = $p['shape'];
            unset($p['accent'], $p['badge'], $p['shape']);

            $product = Product::updateOrCreate(['sku' => $p['sku']], $p);

            $seedJpg = resource_path("seed-images/{$product->sku}.jpg");
            if (file_exists($seedJpg)) {
                $relPath = "products/{$product->sku}.jpg";
                Storage::disk('public')->put($relPath, file_get_contents($seedJpg));
            } else {
                $relPath = "products/{$product->sku}.svg";
                $svg = $this->renderProductIllustration($product, $accent, $badge, $shape);
                Storage::disk('public')->put($relPath, $svg);
            }

            ProductImage::updateOrCreate(
                ['product_id' => $product->id, 'is_primary' => true],
                ['image_path' => $relPath, 'sort_order' => 0]
            );
        }

        Cache::forget('products:active');
        Cache::forget('categories:active');
    }

    private function renderProductIllustration(Product $product, string $accent, string $badge, string $shape): string
    {
        $safeBrand = htmlspecialchars($product->brand, ENT_QUOTES, 'UTF-8');
        $safeSku = htmlspecialchars($product->sku, ENT_QUOTES, 'UTF-8');
        $safeBadge = htmlspecialchars($badge, ENT_QUOTES, 'UTF-8');

        $artwork = match ($shape) {
            'monitor' => <<<SVG
  <rect x="140" y="95" width="320" height="195" rx="14" fill="#0f172a" stroke="{$accent}" stroke-width="4"/>
  <rect x="156" y="111" width="288" height="156" rx="8" fill="{$accent}" opacity="0.22"/>
  <rect x="172" y="128" width="130" height="14" rx="4" fill="#ffffff" opacity="0.75"/>
  <rect x="172" y="152" width="210" height="8" rx="4" fill="#ffffff" opacity="0.4"/>
  <rect x="172" y="172" width="170" height="8" rx="4" fill="#ffffff" opacity="0.3"/>
  <rect x="278" y="290" width="44" height="36" fill="#475569"/>
  <rect x="235" y="324" width="130" height="12" rx="6" fill="#334155"/>
SVG,
            'keyboard' => <<<SVG
  <rect x="110" y="155" width="380" height="135" rx="16" fill="#1e293b" stroke="{$accent}" stroke-width="4"/>
  <rect x="130" y="175" width="340" height="20" rx="4" fill="#475569"/>
  <rect x="130" y="203" width="340" height="20" rx="4" fill="#475569"/>
  <rect x="130" y="231" width="340" height="20" rx="4" fill="#475569"/>
  <rect x="180" y="258" width="180" height="16" rx="4" fill="{$accent}"/>
SVG,
            'mouse' => <<<SVG
  <rect x="240" y="105" width="120" height="205" rx="58" fill="#1e293b" stroke="{$accent}" stroke-width="4"/>
  <line x1="300" y1="108" x2="300" y2="185" stroke="#475569" stroke-width="3"/>
  <rect x="292" y="135" width="16" height="34" rx="8" fill="{$accent}"/>
SVG,
            'webcam' => <<<SVG
  <rect x="180" y="145" width="240" height="105" rx="22" fill="#0f172a" stroke="{$accent}" stroke-width="4"/>
  <circle cx="300" cy="197" r="34" fill="#1e293b" stroke="{$accent}" stroke-width="4"/>
  <circle cx="300" cy="197" r="14" fill="{$accent}"/>
  <rect x="255" y="250" width="90" height="22" rx="6" fill="#334155"/>
SVG,
            'headset' => <<<SVG
  <path d="M195 225 C195 125, 405 125, 405 225" fill="none" stroke="{$accent}" stroke-width="14" stroke-linecap="round"/>
  <rect x="172" y="210" width="44" height="82" rx="18" fill="#0f172a" stroke="{$accent}" stroke-width="3"/>
  <rect x="384" y="210" width="44" height="82" rx="18" fill="#0f172a" stroke="{$accent}" stroke-width="3"/>
  <path d="M210 278 L275 308" stroke="#475569" stroke-width="6" stroke-linecap="round"/>
SVG,
            'router' => <<<SVG
  <rect x="165" y="195" width="270" height="72" rx="14" fill="#0f172a" stroke="{$accent}" stroke-width="4"/>
  <line x1="205" y1="195" x2="185" y2="115" stroke="#334155" stroke-width="8" stroke-linecap="round"/>
  <line x1="300" y1="195" x2="300" y2="105" stroke="#334155" stroke-width="8" stroke-linecap="round"/>
  <line x1="395" y1="195" x2="415" y2="115" stroke="#334155" stroke-width="8" stroke-linecap="round"/>
  <circle cx="215" cy="231" r="6" fill="{$accent}"/>
  <circle cx="240" cy="231" r="6" fill="{$accent}"/>
  <circle cx="265" cy="231" r="6" fill="#22c55e"/>
SVG,
            'switch' => <<<SVG
  <rect x="105" y="175" width="390" height="86" rx="10" fill="#0f172a" stroke="{$accent}" stroke-width="4"/>
  <rect x="130" y="200" width="24" height="22" rx="3" fill="{$accent}" opacity="0.85"/>
  <rect x="164" y="200" width="24" height="22" rx="3" fill="{$accent}" opacity="0.85"/>
  <rect x="198" y="200" width="24" height="22" rx="3" fill="{$accent}" opacity="0.85"/>
  <rect x="232" y="200" width="24" height="22" rx="3" fill="{$accent}" opacity="0.85"/>
  <rect x="266" y="200" width="24" height="22" rx="3" fill="{$accent}" opacity="0.85"/>
  <rect x="300" y="200" width="24" height="22" rx="3" fill="{$accent}" opacity="0.85"/>
  <rect x="360" y="200" width="36" height="22" rx="3" fill="#22c55e" opacity="0.85"/>
  <rect x="406" y="200" width="36" height="22" rx="3" fill="#22c55e" opacity="0.85"/>
SVG,
            'cable' => <<<SVG
  <path d="M165 245 C165 130, 435 130, 435 245 C435 310, 210 310, 210 215" fill="none" stroke="{$accent}" stroke-width="14" stroke-linecap="round"/>
  <rect x="148" y="245" width="34" height="46" rx="6" fill="#0f172a"/>
  <rect x="193" y="175" width="34" height="46" rx="6" fill="#0f172a"/>
SVG,
            'paper' => <<<SVG
  <rect x="195" y="125" width="210" height="185" rx="12" fill="#ffffff" stroke="{$accent}" stroke-width="4"/>
  <rect x="220" y="155" width="160" height="12" rx="4" fill="{$accent}" opacity="0.8"/>
  <rect x="220" y="182" width="120" height="8" rx="4" fill="#94a3b8"/>
  <rect x="220" y="202" width="145" height="8" rx="4" fill="#cbd5e1"/>
  <rect x="220" y="222" width="110" height="8" rx="4" fill="#cbd5e1"/>
  <rect x="220" y="258" width="160" height="22" rx="6" fill="{$accent}" opacity="0.18"/>
SVG,
            default => <<<SVG
  <rect x="145" y="165" width="310" height="110" rx="16" fill="#0f172a" stroke="{$accent}" stroke-width="4"/>
  <rect x="175" y="208" width="60" height="22" rx="4" fill="{$accent}"/>
  <rect x="255" y="208" width="44" height="22" rx="4" fill="#334155"/>
  <rect x="315" y="208" width="44" height="22" rx="4" fill="#334155"/>
  <circle cx="395" cy="219" r="9" fill="#22c55e"/>
SVG,
        };

        return <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#e2e8f0"/>
    </linearGradient>
  </defs>
  <rect width="600" height="450" fill="url(#bg)"/>
  <circle cx="485" cy="88" r="120" fill="{$accent}" opacity="0.11"/>
  <circle cx="105" cy="365" r="95" fill="{$accent}" opacity="0.09"/>
  <rect x="38" y="34" width="126" height="32" rx="16" fill="{$accent}"/>
  <text x="101" y="55" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" fill="#ffffff" text-anchor="middle">{$safeBadge}</text>
  <text x="562" y="55" font-family="monospace" font-size="12" font-weight="700" fill="#64748b" text-anchor="end">{$safeBrand}</text>
  {$artwork}
  <text x="300" y="395" font-family="monospace" font-size="14" font-weight="700" fill="#475569" text-anchor="middle">{$safeSku} • HSN {$product->hsn_code} • {$product->gst_rate}% GST</text>
</svg>
SVG;
    }
}
