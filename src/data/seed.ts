import type { WorkspaceState } from '../types/domain';
import { addMonths, currentYearMonth } from '../core/money';

export const ROVER_IMAGE = '/src/assets/images/project_rover_1798114639313.jpg';
export const WEATHER_IMAGE = '/src/assets/images/project_weather_node_1798114640045.jpg';
export const HERO_BENCH_IMAGE = '/src/assets/images/hero_maker_bench_1798114637012.jpg';

export function createSeedState(): WorkspaceState {
  const thisMonth = currentYearMonth();
  const nextMonth = addMonths(thisMonth, 1);
  const m2 = addMonths(thisMonth, 2);
  const now = new Date().toISOString();
  const twoDaysAgo = new Date(Date.now() - 2 * 86400_000).toISOString();
  const fiveDaysAgo = new Date(Date.now() - 5 * 86400_000).toISOString();
  const todayDate = now.slice(0, 10);
  const dueSoon = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
  const overdue = new Date(Date.now() - 1 * 86400_000).toISOString().slice(0, 10);

  return {
    components: [
      {
        id: 'cmp-esp32s3',
        name: 'ESP32-S3 DevKitC',
        category: 'Microcontroller',
        specs: 'Dual-core 240 MHz, 8 MB PSRAM, Wi-Fi/BLE 5',
        qtyOwned: 4,
        qtyDamaged: 0,
        unitCostPaise: 62000,
        location: 'Drawer A1 · MCU',
        datasheetUrl: 'https://docs.espressif.com/projects/esp-idf/en/latest/esp32s3/',
        createdAt: fiveDaysAgo,
        updatedAt: twoDaysAgo,
      },
      {
        id: 'cmp-rp2040',
        name: 'Raspberry Pi Pico W',
        category: 'Microcontroller',
        specs: 'RP2040 dual-core ARM, 2.4 GHz wireless, 26 GPIO',
        qtyOwned: 3,
        qtyDamaged: 1,
        unitCostPaise: 54000,
        location: 'Drawer A1 · MCU',
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
      {
        id: 'cmp-bme280',
        name: 'BME280 Environmental Sensor',
        category: 'Sensor',
        specs: 'I2C/SPI temp, humidity, barometric pressure, 3.3V',
        qtyOwned: 5,
        qtyDamaged: 0,
        unitCostPaise: 24000,
        location: 'Bin B2 · Sensors',
        createdAt: fiveDaysAgo,
        updatedAt: twoDaysAgo,
      },
      {
        id: 'cmp-vl53l1x',
        name: 'VL53L1X Time-of-Flight Sensor',
        category: 'Sensor',
        specs: '4 m laser ranging, I2C interface, 50 Hz max',
        qtyOwned: 2,
        qtyDamaged: 0,
        unitCostPaise: 58000,
        location: 'Bin B2 · Sensors',
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
      {
        id: 'cmp-oled',
        name: '0.96" OLED Display (SSD1306)',
        category: 'Display',
        specs: '128×64 monochrome I2C, 3.3–5V logic',
        qtyOwned: 4,
        qtyDamaged: 0,
        unitCostPaise: 19000,
        location: 'Drawer A2 · Displays',
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
      {
        id: 'cmp-tb6612',
        name: 'TB6612FNG Dual Motor Driver',
        category: 'Actuator',
        specs: '1.2A continuous / 3.2A peak per channel, 4.5–13.5V',
        qtyOwned: 3,
        qtyDamaged: 0,
        unitCostPaise: 26000,
        location: 'Bin C1 · Motors',
        createdAt: fiveDaysAgo,
        updatedAt: twoDaysAgo,
      },
      {
        id: 'cmp-lipo-3s',
        name: '3S 2200mAh LiPo Pack',
        category: 'Power & Battery',
        specs: '11.1V nominal, 30C discharge, XT60 connector',
        qtyOwned: 2,
        qtyDamaged: 0,
        unitCostPaise: 165000,
        location: 'Steel Box P1 · LiPo Safe',
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
      {
        id: 'cmp-buck-5v',
        name: 'MP1584EN 5V Buck Converter',
        category: 'Power & Battery',
        specs: '4.5–28V input, 5V 3A output, adjustable trimpot',
        qtyOwned: 6,
        qtyDamaged: 0,
        unitCostPaise: 11000,
        location: 'Drawer C2 · Power',
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
      {
        id: 'cmp-solar-6v',
        name: '6V 2W Monocrystalline Solar Panel',
        category: 'Power & Battery',
        specs: '110×136 mm epoxy-sealed, 330 mA peak',
        qtyOwned: 2,
        qtyDamaged: 0,
        unitCostPaise: 42000,
        location: 'Shelf D1 · Enclosures',
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
      {
        id: 'cmp-lora',
        name: 'SX1262 LoRa Module (868 MHz)',
        category: 'RF & Comms',
        specs: 'SPI, +22 dBm TX, low-power sleep 1.2 µA',
        qtyOwned: 2,
        qtyDamaged: 0,
        unitCostPaise: 89000,
        location: 'Drawer A3 · RF',
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
      {
        id: 'cmp-standoffs',
        name: 'M3 Brass Hex Standoff Kit',
        category: 'Fastener & Wiring',
        specs: 'Assorted 6–20 mm, nuts & socket screws (120 pcs)',
        qtyOwned: 2,
        qtyDamaged: 0,
        unitCostPaise: 32000,
        location: 'Organizer E1 · Hardware',
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
      {
        id: 'cmp-sg90',
        name: 'MG90S Metal Gear Micro Servo',
        category: 'Actuator',
        specs: '4.8–6V, 2.2 kg·cm torque, 180° travel',
        qtyOwned: 4,
        qtyDamaged: 1,
        unitCostPaise: 21000,
        location: 'Bin C1 · Motors',
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
    ],
    projects: [
      {
        id: 'prj-rover',
        title: 'ARIS-1 Indoor Mapping Rover',
        goal: 'Autonomous 4WD rover with 360° LiDAR, ROS 2 odometry, and safe indoor obstacle avoidance on a student budget.',
        status: 'active',
        repoUrl: 'https://github.com/maker-lab/aris-1-rover',
        localPath: '~/projects/aris-1-rover',
        coverImage: ROVER_IMAGE,
        lastWorkedAt: twoDaysAgo,
        createdAt: fiveDaysAgo,
        updatedAt: twoDaysAgo,
      },
      {
        id: 'prj-weather',
        title: 'Enviro Node 01 (Solar Weather Station)',
        goal: 'Off-grid rooftop sensor node logging temperature, humidity, pressure, and wind speed over LoRa for 6 months without battery swaps.',
        status: 'paused',
        repoUrl: 'https://github.com/maker-lab/enviro-node-01',
        localPath: '~/projects/enviro-node-01',
        coverImage: WEATHER_IMAGE,
        sharedWith: ['ananya-lab'],
        lastWorkedAt: fiveDaysAgo,
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
      {
        id: 'prj-bench-psu',
        title: 'USB-PD Bench Power Supply',
        goal: 'Compact programmable 0–24V current-limited bench supply with OLED readout and rotary encoder.',
        status: 'planned',
        lastWorkedAt: fiveDaysAgo,
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
    ],
    allocations: [
      {
        id: 'alc-1',
        projectId: 'prj-rover',
        componentId: 'cmp-esp32s3',
        qty: 1,
        createdAt: fiveDaysAgo,
      },
      {
        id: 'alc-2',
        projectId: 'prj-rover',
        componentId: 'cmp-tb6612',
        qty: 2,
        createdAt: fiveDaysAgo,
      },
      {
        id: 'alc-3',
        projectId: 'prj-rover',
        componentId: 'cmp-lipo-3s',
        qty: 1,
        createdAt: fiveDaysAgo,
      },
      {
        id: 'alc-4',
        projectId: 'prj-rover',
        componentId: 'cmp-vl53l1x',
        qty: 1,
        createdAt: fiveDaysAgo,
      },
      {
        id: 'alc-5',
        projectId: 'prj-weather',
        componentId: 'cmp-esp32s3',
        qty: 1,
        createdAt: fiveDaysAgo,
      },
      {
        id: 'alc-6',
        projectId: 'prj-weather',
        componentId: 'cmp-bme280',
        qty: 2,
        createdAt: fiveDaysAgo,
      },
      {
        id: 'alc-7',
        projectId: 'prj-weather',
        componentId: 'cmp-solar-6v',
        qty: 1,
        createdAt: fiveDaysAgo,
      },
      {
        id: 'alc-8',
        projectId: 'prj-weather',
        componentId: 'cmp-lora',
        qty: 1,
        createdAt: fiveDaysAgo,
      },
    ],
    bomItems: [
      {
        id: 'bom-chassis',
        projectId: 'prj-rover',
        name: 'CNC Anodized Aluminum Chassis Plate',
        qty: 1,
        unitPricePaise: 650000,
        priority: 1,
        manualOrder: 1,
        dependsOn: [],
        purchasedAt: fiveDaysAgo,
        notes: 'Delivered and tapped M3 holes',
      },
      {
        id: 'bom-motors',
        projectId: 'prj-rover',
        name: '4× Encoder Gearmotors (12V 300 RPM)',
        qty: 1,
        unitPricePaise: 780000,
        priority: 1,
        manualOrder: 2,
        dependsOn: ['bom-chassis'],
        notes: 'Needed before PID wheel tuning',
      },
      {
        id: 'bom-wheels',
        projectId: 'prj-rover',
        name: '85 mm All-Terrain Rubber Wheel Set',
        qty: 1,
        unitPricePaise: 240000,
        priority: 1,
        manualOrder: 3,
        dependsOn: ['bom-motors'],
      },
      {
        id: 'bom-sbc',
        projectId: 'prj-rover',
        name: 'Single-Board Computer (8 GB RAM)',
        qty: 1,
        unitPricePaise: 850000,
        priority: 1,
        manualOrder: 4,
        dependsOn: [],
        volatilePrice: true,
        notes: 'Prices fluctuate by vendor — verify before purchase',
      },
      {
        id: 'bom-lidar',
        projectId: 'prj-rover',
        name: 'RPLiDAR A1M8 360° Laser Scanner',
        qty: 1,
        unitPricePaise: 1450000,
        priority: 2,
        manualOrder: 5,
        dependsOn: ['bom-sbc'],
        notes: 'Save up across two months if allowance is ₹10,000/mo',
      },
      {
        id: 'bom-lipo-spare',
        projectId: 'prj-rover',
        name: '3S 4000mAh LiPo Flight Pack (Spare)',
        qty: 1,
        unitPricePaise: 380000,
        priority: 2,
        manualOrder: 6,
        dependsOn: ['bom-motors'],
        perishable: true,
        notes: 'Buy near final assembly to avoid shelf degradation',
      },
      {
        id: 'bom-carbon-deck',
        projectId: 'prj-rover',
        name: 'Carbon Fiber Top Deck & Mounts',
        qty: 1,
        unitPricePaise: 420000,
        priority: 3,
        manualOrder: 7,
        dependsOn: ['bom-lidar'],
      },
      {
        id: 'bom-weather-encl',
        projectId: 'prj-weather',
        name: 'IP65 Brushed Aluminum & Acrylic Enclosure',
        qty: 1,
        unitPricePaise: 320000,
        priority: 1,
        manualOrder: 1,
        dependsOn: [],
      },
      {
        id: 'bom-anemometer',
        projectId: 'prj-weather',
        name: 'Mini Cup Anemometer Sensor',
        qty: 1,
        unitPricePaise: 290000,
        priority: 2,
        manualOrder: 2,
        dependsOn: ['bom-weather-encl'],
      },
    ],
    fundingEntries: [
      {
        id: 'fnd-1',
        projectId: 'prj-rover',
        month: thisMonth,
        expectedPaise: 1000000,
        receivedPaise: 1000000,
        contributor: 'Monthly budget',
      },
      {
        id: 'fnd-2',
        projectId: 'prj-rover',
        month: nextMonth,
        expectedPaise: 1000000,
        receivedPaise: null,
        contributor: 'Monthly budget',
      },
      {
        id: 'fnd-3',
        projectId: 'prj-rover',
        month: m2,
        expectedPaise: 1000000,
        receivedPaise: null,
        contributor: 'Monthly budget',
      },
    ],
    expenses: [
      {
        id: 'exp-1',
        projectId: 'prj-rover',
        bomItemId: 'bom-chassis',
        description: 'CNC aluminum chassis plate + anodizing',
        amountPaise: 650000,
        date: todayDate,
      },
    ],
    milestones: [
      {
        id: 'ms-1',
        projectId: 'prj-rover',
        title: 'Bench-test ESP32-S3 motor PWM & encoder interrupts',
        order: 1,
        status: 'done',
        targetMonth: thisMonth,
      },
      {
        id: 'ms-2',
        projectId: 'prj-rover',
        title: 'Wire dual TB6612FNG drivers & 5V buck rail',
        order: 2,
        status: 'done',
        targetMonth: thisMonth,
      },
      {
        id: 'ms-3',
        projectId: 'prj-rover',
        title: 'Assemble gearmotors, wheels, and calibrate PID',
        order: 3,
        status: 'in_progress',
        targetMonth: nextMonth,
      },
      {
        id: 'ms-4',
        projectId: 'prj-rover',
        title: 'Mount RPLiDAR A1M8 and run SLAM map capture',
        order: 4,
        status: 'todo',
        targetMonth: m2,
      },
      {
        id: 'ms-5',
        projectId: 'prj-weather',
        title: 'Verify BME280 deep-sleep current draw (< 25 µA)',
        order: 1,
        status: 'done',
        targetMonth: thisMonth,
      },
      {
        id: 'ms-6',
        projectId: 'prj-weather',
        title: 'Weatherproof acrylic gasket & mount solar panel',
        order: 2,
        status: 'todo',
        targetMonth: nextMonth,
      },
    ],
    progressLogs: [
      {
        id: 'log-1',
        projectId: 'prj-rover',
        done: 'Verified 3.3V and 5V buck converter rails under 1.8A dummy load; flashed ESP32-S3 quadrature encoder firmware.',
        nextStep: 'Order the 4× encoder gearmotors and mount the aluminum brackets before calibrating wheel PID gains.',
        blockers: 'Waiting for next month gearmotor delivery before running closed-loop floor tests.',
        commitSha: 'a4f92c1',
        createdAt: twoDaysAgo,
      },
      {
        id: 'log-2',
        projectId: 'prj-weather',
        done: 'Bench-logged BME280 + LoRa packet transmission every 10 minutes for 48 hours at 3.85V.',
        nextStep: 'Seal the brushed aluminum enclosure louvres and test rooftop solar MPPT charging curve.',
        blockers: 'Paused until anodized enclosure gasket arrives.',
        commitSha: '7d10be8',
        createdAt: fiveDaysAgo,
      },
    ],
    documents: [
      {
        id: 'doc-esp32',
        title: 'ESP32-S3 Power & GPIO Notes',
        source: 'datasheets/esp32-s3-notes.md',
        type: 'datasheet',
        updatedAt: twoDaysAgo,
        content: `# ESP32-S3 Power & GPIO Reference

## Power Supply Requirements
The ESP32-S3 requires a stable 3.3V rail capable of delivering at least 500 mA peak during Wi-Fi transmission bursts. When running motors or servos from the same 3S LiPo pack, always isolate logic power through a dedicated MP1584EN 5V buck converter followed by an LDO, with 470 µF decoupling near the servo rail.

## Safe Strapping & PWM Pins
Avoid GPIO 0, GPIO 3, GPIO 45, and GPIO 46 for motor direction signals because they control boot mode and flash voltage at reset. For TB6612FNG PWM channels, GPIO 4, 5, 6, and 7 work cleanly with LEDC timers at 20 kHz to keep motors silent.

## I2C Bus Wiring
Recommended default pins for I2C sensors (BME280, VL53L1X, SSD1306 OLED) are SDA = GPIO 8 and SCL = GPIO 9 with 4.7 kΩ pull-up resistors to 3.3V. Keep bus runs under 30 cm when running at 400 kHz fast mode.`,
      },
      {
        id: 'doc-lipo',
        title: '3S LiPo Battery Handling Guide',
        source: 'guides/lipo-safety.md',
        type: 'guide',
        updatedAt: fiveDaysAgo,
        content: `# 3S LiPo Battery Safety & Storage

## Voltage Limits
A 3S LiPo pack has a nominal voltage of 11.1V (3.7V per cell) and a full charge voltage of 12.6V (4.2V per cell). Never discharge any individual cell below 3.0V under load; set your firmware low-voltage cutoff alarm to 10.2V (3.4V per cell) for longevity.

## Storage Voltage
If the rover will sit unused for more than 72 hours, balance-charge or discharge the pack to storage voltage (3.80V–3.85V per cell, or 11.4V–11.55V total). Storing fully charged packs accelerates puffing and capacity loss.

## Charging Precautions
Always use a balance charger inside a steel ammo box or fire-resistant LiPo bag away from flammable benches. Inspect leads, XT60 connectors, and cell firmness before every session.`,
      },
      {
        id: 'doc-aris-readme',
        title: 'ARIS-1 Rover README',
        source: 'aris-1-rover/README.md',
        type: 'readme',
        updatedAt: twoDaysAgo,
        content: `# ARIS-1 Autonomous Mapping Rover

## Architecture Overview
ARIS-1 combines an ESP32-S3 real-time base controller with a high-level Linux SBC running ROS 2 Humble. The ESP32 handles quadrature encoder interrupts, TB6612FNG PWM motor drive, and battery voltage telemetry over USB serial at 115200 baud.

## Budget & Procurement Notes
Total planned BOM is ₹47,700 (including the CNC chassis plate already purchased for ₹6,500). At a ₹10,000 monthly allowance, the remaining gearmotors, wheels, SBC, and RPLiDAR A1M8 are phased sequentially with a spare LiPo held until final assembly.

## Quick Resume Checklist
1. Check 3S LiPo storage voltage before powering the buck rail.
2. Confirm emergency stop rocker switch is OFF before USB flashing.
3. Run the bench wheel test script with the chassis elevated off the table.`,
      },
    ],
    reminders: [
      {
        id: 'rem-1',
        projectId: 'prj-rover',
        title: 'Check 3S LiPo storage voltage (target 3.82V/cell)',
        dueAt: dueSoon,
        intervalDays: 14,
        enabled: true,
      },
      {
        id: 'rem-2',
        projectId: 'prj-weather',
        title: 'Review paused Enviro Node enclosure gasket quote',
        dueAt: overdue,
        intervalDays: 30,
        enabled: true,
      },
    ],
    auditLog: [
      {
        id: 'aud-1',
        actor: 'user',
        action: 'allocate_part',
        target: 'ESP32-S3 DevKitC',
        summary: 'Allocated 1 unit to ARIS-1 Indoor Mapping Rover',
        createdAt: fiveDaysAgo,
      },
      {
        id: 'aud-2',
        actor: 'user',
        action: 'log_expense',
        target: 'ARIS-1 Indoor Mapping Rover',
        summary: 'Recorded ₹6,500 expense for CNC aluminum chassis plate',
        createdAt: todayDate + 'T09:30:00.000Z',
      },
    ],
    savedIdeas: [
      {
        id: 'idea-seed-1',
        title: 'Solar LoRa Garden Moisture Node',
        pitch: 'Use your spare ESP32-S3, BME280, SX1262 LoRa module, and 6V solar panel to stream microclimate alerts across 500 meters.',
        source: 'ai',
        partsUsed: [
          { componentId: 'cmp-esp32s3', name: 'ESP32-S3 DevKitC', qty: 1 },
          { componentId: 'cmp-bme280', name: 'BME280 Environmental Sensor', qty: 1 },
          { componentId: 'cmp-solar-6v', name: '6V 2W Monocrystalline Solar Panel', qty: 1 },
          { componentId: 'cmp-lora', name: 'SX1262 LoRa Module (868 MHz)', qty: 1 },
        ],
        partsMissing: [
          { name: 'Capacitive Soil Moisture Probe', qty: 1, estimatedPaise: 18000 },
          { name: '18650 Li-ion Battery Holder + TP4056', qty: 1, estimatedPaise: 24000 },
        ],
        difficulty: 'Intermediate',
        estimatedHours: 8,
        skills: ['I2C sensors', 'LoRa packet framing', 'Deep sleep power tuning'],
        firstSteps: [
          'Wire BME280 to GPIO 8/9 and print readings over USB serial.',
          'Configure SX1262 LoRa TX interval with ESP32 deep sleep.',
          'Verify 6V solar panel open-circuit voltage in direct sun before connecting charger.',
        ],
        safetyNotes: [
          'Battery safety: Charge LiPo/Li-ion packs with a balance charger inside a fire-resistant bag and never discharge below 3.0V per cell.',
        ],
        createdAt: twoDaysAgo,
      },
    ],
    budgetVersions: [
      {
        id: 'bver-1',
        projectId: 'prj-rover',
        label: 'Initial baseline plan',
        totalCostPaise: 4770000,
        completionMonth: addMonths(thisMonth, 4),
        monthsCount: 5,
        createdAt: fiveDaysAgo,
      },
    ],
    plugins: [
      {
        id: 'plg-markitdown',
        name: 'markitdown-mcp',
        version: '0.1.2',
        author: 'Rupy.AI Bundled',
        license: 'MIT',
        type: 'mcp',
        command: 'markitdown-mcp --stdio',
        commitSha: 'c8f19d2',
        description: 'Converts local PDF, DOCX, XLSX, and HTML datasheets into clean Markdown chunks for RAG indexing.',
        transport: 'stdio',
        bundled: true,
        enabled: true,
        healthStatus: 'ok',
        logs: ['Manifest validated against bundled checksum.', 'Idle — awaiting local file conversion request.'],
        permissions: [
          { id: 'read_files', label: 'Read selected datasheet files', approved: true },
          { id: 'write_files', label: 'Write converted Markdown cache', approved: true },
          { id: 'network', label: 'External network access', approved: false },
        ],
      },
      {
        id: 'plg-git-readonly',
        name: 'github-status-reader',
        version: '1.0.0',
        author: 'Rupy.AI Contributors',
        license: 'AGPL-3.0',
        type: 'skill',
        command: 'skill://skills/github-status/SKILL.md',
        commitSha: '4e20a7b',
        repository: 'https://github.com/rupy-ai/github-status-reader',
        description: 'Reads commit summaries and README diffs for resume briefs. Never pushes or modifies repositories without approval.',
        transport: 'local',
        bundled: false,
        enabled: false,
        healthStatus: 'idle',
        logs: ['Installed disabled by default pending user review.'],
        permissions: [
          { id: 'read_files', label: 'Read local repository metadata', approved: false },
          { id: 'network', label: 'Connect to GitHub API (read-only)', approved: false },
        ],
      },
    ],
    skills: [
      {
        id: 'skl-bom',
        folder: 'skills/bom-sanity/SKILL.md',
        name: 'BOM Sanity Check',
        summary: 'Reviews power budgets, voltage logic levels (3.3V vs 5V), and missing pull-up resistors before ordering parts.',
        enabled: true,
        content: `---
name: bom-sanity
description: Check power rails, voltage logic levels, and connector compatibility on maker bills of materials.
---

# BOM Sanity Check Rules
1. Confirm every sensor matches microcontroller logic voltage (3.3V on ESP32-S3 / RP2040).
2. Add 15–20% current headroom on buck converters over combined peak motor and radio draw.
3. Verify I2C addresses do not collide when chaining two or more sensors on the same bus.
4. Keep LiPo packs at the end of procurement plans to minimize shelf storage degradation.`,
      },
      {
        id: 'skl-safety',
        folder: 'skills/bench-safety/SKILL.md',
        name: 'Workbench Safety Checklist',
        summary: 'Mandatory safety checks for LiPo packs, AC mains relays, spinning propellers, and high-current motor wiring.',
        enabled: true,
        content: `---
name: bench-safety
description: Attach practical safety guardrails for high-energy maker builds.
---

# Bench Safety Protocol
- **LiPo / Li-ion**: Balance charge inside a fire-safe container; verify cell voltages before storage.
- **Mains AC**: Fully enclose 230V/120V wiring; use fused opto-isolated relays.
- **Propellers & Rotors**: Remove props during PID and ESC calibration on the bench.
- **High-Current Rails**: Avoid solderless breadboards above 1A; use proper wire gauge and inline fuses.`,
      },
    ],
    profile: {
      displayName: 'Maker Bench',
      username: 'maker_bench',
      bio: 'Building autonomous rovers, solar sensor nodes, and compact bench instruments.',
      organization: 'Open Robotics Club',
      skills: ['ESP32-S3', 'KiCad', 'PID Control', 'LoRa'],
      interests: ['Robotics', 'Low-power IoT', 'Bench Tools'],
      location: 'Bengaluru, IN',
      email: 'guest@local.workbench',
      githubConnected: false,
    },
    firstRunDismissed: false,
    settings: {
      theme: 'light',
      currency: 'INR',
      defaultMonthlyAllowancePaise: 1000000, // ₹10,000
      buyCheaperFirst: false,
      reminderIntervalDays: 14,
      ownerName: 'Maker Bench',
    },
    projectWorkspaces: [
      {
        projectId: 'prj-rover',
        version: 'v0.3.0',
        existingPaths: ['rupy.json', 'firmware', 'mechanical/cad', 'mechanical/stl', 'docs/datasheets'],
        firmwareFiles: ['firmware/platformio.ini', 'firmware/src/main.cpp'],
        parametricFile: 'mechanical/cad/motor_bracket.scad',
        parametricSource: `// ARIS-1 Motor Bracket — Master Parametric Source
// Export STL to mechanical/stl/ (never commit G-code or invoices)

width_mm = 42;
height_mm = 38;
base_length_mm = 34;
thickness_mm = 5;
shaft_bore_mm = 5.0; // Nominal motor shaft clearance

module motor_bracket() {
  difference() {
    union() {
      cube([width_mm, base_length_mm, thickness_mm], center = false);
      cube([width_mm, thickness_mm, height_mm], center = false);
    }
    translate([width_mm / 2, thickness_mm + 1, height_mm / 2])
      rotate([90, 0, 0])
        cylinder(h = thickness_mm + 2, d = shaft_bore_mm, $fn = 48);
  }
}

motor_bracket();`,
        versionTags: [
          { version: 'v0.3.0', date: todayDate, summary: 'Dual TB6612FNG wiring verified; bracket Rev A fit-test logged', author: 'Maker Bench' },
          { version: 'v0.2.0', date: fiveDaysAgo.slice(0, 10), summary: 'ESP32-S3 encoder interrupt firmware baseline', author: 'Maker Bench' },
        ],
        externalCadFiles: [
          { id: 'cad-1', projectId: 'prj-rover', name: 'chassis_base_plate.dxf', format: 'DXF', revisionLabel: 'Rev A', sizeBytes: 420_000, note: 'Open in LibreCAD / Fusion for CNC laser quoting' },
          { id: 'cad-2', projectId: 'prj-rover', name: 'rover_assembly_v03.step', format: 'STEP', revisionLabel: 'Rev B', sizeBytes: 14_800_000, note: 'Master assembly export — open in FreeCAD' },
          { id: 'cad-3', projectId: 'prj-rover', name: 'motor_bracket_master.FCStd', format: 'FCStd', revisionLabel: 'Rev A', sizeBytes: 3_200_000, note: 'Editable FreeCAD source file' },
        ],
      },
      {
        projectId: 'prj-weather',
        version: 'v0.1.0',
        existingPaths: ['firmware', 'docs/datasheets'],
        firmwareFiles: ['firmware/enviro_node/enviro_node.ino'],
        parametricFile: 'mechanical/cad/solar_hood.scad',
        parametricSource: `// Enviro Node 01 Solar Hood\nwall_mm = 3.0;\nmount_hole_mm = 3.4;\n`,
        versionTags: [
          { version: 'v0.1.0', date: fiveDaysAgo.slice(0, 10), summary: 'Initial BME280 + LoRa deep sleep bench test', author: 'Ananya' },
        ],
        externalCadFiles: [
          { id: 'cad-4', projectId: 'prj-weather', name: 'acrylic_front_panel.dxf', format: 'DXF', revisionLabel: 'Rev A', sizeBytes: 185_000, note: '2 mm clear acrylic cut profile' },
        ],
      },
    ],
    partRevisions: [
      {
        id: 'rev-bracket-a',
        projectId: 'prj-rover',
        partName: 'Motor Bracket',
        revisionLabel: 'Rev A',
        files: [
          { name: 'motor_bracket_revA.stl', hash: '9a4f21c8e301', sizeBytes: 168_400 },
          { name: 'motor_bracket.scad', hash: '3f88d10b4c9a', sizeBytes: 612 },
        ],
        boreDiameterMm: 5.0,
        reason: 'Initial PETG bracket mount for 12V encoder gearmotor',
        author: 'Maker Bench',
        date: twoDaysAgo.slice(0, 10),
        linkedIssueId: 'iss-bracket-bore',
        printResult: 'fail',
        masterCadFile: 'mechanical/cad/motor_bracket.scad',
      },
      {
        id: 'rev-bracket-b',
        projectId: 'prj-rover',
        partName: 'Motor Bracket',
        revisionLabel: 'Rev B',
        files: [
          { name: 'motor_bracket_revB.stl', hash: 'd12e8b4f7a19', sizeBytes: 168_400 },
          { name: 'motor_bracket_revB.scad', hash: '7c44a09e2f31', sizeBytes: 638 },
        ],
        boreDiameterMm: 6.0,
        reason: 'Enlarged shaft bore by +1.0 mm after PETG shrinkage measurement on Rev A',
        author: 'Maker Bench',
        date: todayDate,
        linkedIssueId: 'iss-bracket-bore',
        printResult: 'unprinted',
        masterCadFile: 'mechanical/cad/motor_bracket.scad',
      },
    ],
    printers: [
      { id: 'prn-mk4', name: 'Prusa MK4', model: 'MK4 Input Shaper', status: 'idle', endpoint: 'http://octopi.local' },
      { id: 'prn-e3', name: 'Ender-3 S3', model: 'Klipper / Moonraker', status: 'idle', endpoint: 'http://ender3.local:7125' },
    ],
    printJobs: [
      {
        id: 'job-bracket-a',
        projectId: 'prj-rover',
        partName: 'Motor Bracket',
        revisionLabel: 'Rev A',
        printerId: 'prn-mk4',
        material: 'PETG',
        estimatedHours: 2.5,
        estimatedGrams: 38,
        status: 'failed',
        gcodeFilename: 'bracket_revA_020_petg.gcode',
        notes: 'Shaft bore measured 4.1 mm instead of 5.0 mm — needs Rev B',
        createdAt: twoDaysAgo,
      },
      {
        id: 'job-lidar-mount',
        projectId: 'prj-rover',
        partName: 'RPLiDAR Riser Mount',
        revisionLabel: 'Rev A',
        printerId: 'prn-e3',
        material: 'PLA+',
        estimatedHours: 6.5,
        estimatedGrams: 74,
        status: 'queued',
        gcodeFilename: 'lidar_riser_revA.gcode',
        notes: 'Can run unattended overnight',
        createdAt: todayDate + 'T08:00:00.000Z',
      },
    ],
    scheduleTasks: [
      {
        id: 'tsk-fw-pid',
        projectId: 'prj-rover',
        title: 'Write ESP32-S3 PID velocity loop firmware',
        resource: 'human',
        durationHours: 4,
        dependsOn: [],
        status: 'in_progress',
        priority: 1,
        assignee: 'Maker Bench',
      },
      {
        id: 'tsk-print-lidar',
        projectId: 'prj-rover',
        title: 'Print RPLiDAR Riser Mount (Rev A, unattended)',
        resource: 'printer',
        durationHours: 6.5,
        dependsOn: [],
        status: 'todo',
        priority: 2,
        unattended: true,
        linkedPartId: 'lidar-riser',
        linkedRevisionLabel: 'Rev A',
        linkedPrintJobId: 'job-lidar-mount',
      },
      {
        id: 'tsk-delivery-motors',
        projectId: 'prj-rover',
        title: 'Receive 4× Encoder Gearmotors parcel (Robu.in)',
        resource: 'delivery',
        durationHours: 0,
        dependsOn: [],
        status: 'todo',
        priority: 1,
        earliestStartDate: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10),
      },
      {
        id: 'tsk-mount-motors',
        projectId: 'prj-rover',
        title: 'Assemble gearmotors into chassis with final brackets',
        resource: 'human',
        durationHours: 3,
        dependsOn: ['tsk-delivery-motors'],
        status: 'blocked',
        priority: 1,
        assignee: 'Maker Bench',
      },
      {
        id: 'tsk-cnc-deburr',
        projectId: 'prj-rover',
        title: 'Drill & countersink M3 deck holes on drill press',
        resource: 'machine',
        durationHours: 1.5,
        dependsOn: [],
        status: 'todo',
        priority: 2,
        assignee: 'Ananya',
      },
    ],
    orders: [
      {
        id: 'ord-motors',
        projectId: 'prj-rover',
        title: '4× Encoder Gearmotors (12V 300 RPM)',
        vendor: 'Robu.in',
        productLinks: ['https://robu.in/product/12v-300rpm-encoder-gearmotor'],
        unitPricePaise: 780000,
        qty: 1,
        orderNumber: 'ROBU-2026-1042',
        courier: 'Delhivery',
        awb: 'DLV482910384',
        status: 'shipped',
        expectedDate: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10),
        unblocksTaskIds: ['tsk-delivery-motors', 'tsk-mount-motors'],
        inventoryComponentName: '12V 300RPM Encoder Gearmotor',
        notes: 'Verify encoder wiring harness pinout on arrival',
      },
      {
        id: 'ord-wheels',
        projectId: 'prj-rover',
        title: '85 mm All-Terrain Rubber Wheel Set',
        vendor: 'Evelta Electronics',
        productLinks: ['https://evelta.com/85mm-robot-wheel-set'],
        unitPricePaise: 240000,
        qty: 1,
        orderNumber: 'EV-88321',
        courier: 'BlueDart',
        awb: 'BD77219831',
        status: 'ordered',
        expectedDate: new Date(Date.now() + 4 * 86400_000).toISOString().slice(0, 10),
        unblocksTaskIds: [],
        inventoryComponentName: '85mm Rubber Robot Wheel',
      },
      {
        id: 'ord-lidar',
        projectId: 'prj-rover',
        title: 'RPLiDAR A1M8 360° Laser Scanner',
        vendor: 'Robocraze',
        productLinks: ['https://robocraze.com/products/rplidar-a1m8'],
        unitPricePaise: 1450000,
        qty: 1,
        orderNumber: '',
        courier: '',
        awb: '',
        status: 'planned',
        expectedDate: addMonths(thisMonth, 1) + '-15',
        unblocksTaskIds: [],
        inventoryComponentName: 'RPLiDAR A1M8 Scanner',
      },
    ],
    invoices: [
      {
        id: 'inv-chassis',
        projectId: 'prj-rover',
        filename: 'chassis_anodize_invoice.pdf',
        vendor: 'Apex CNC Workshop',
        invoiceNumber: 'ACW-2026-081',
        invoiceDate: todayDate,
        subtotalPaise: 550847,
        taxPaise: 99153,
        totalPaise: 650000,
        itemsSummary: 'CNC anodized aluminum chassis plate + M3 tapping',
        confirmedByUser: true,
        localOnly: true,
      },
    ],
    issues: [
      {
        id: 'iss-bracket-bore',
        projectId: 'prj-rover',
        partName: 'Motor Bracket',
        revisionLabel: 'Rev A',
        designedValue: '5.0 mm bore',
        measuredValue: '4.1 mm bore',
        symptom: 'Shaft bore printed ~1 mm too small — gearmotor collar will not seat.',
        rootCause: 'PETG vertical hole shrinkage + inner-wall seam bulge on Prusa MK4.',
        fix: 'Enlarge shaft_bore_mm from 5.0 to 6.0 in OpenSCAD master source; test compact coupon first.',
        severity: 'medium',
        stage: 'reported',
        linkedNewRevision: 'Rev B',
        material: 'PETG',
        printer: 'Prusa MK4',
        partType: 'bracket',
        createdAt: twoDaysAgo,
        updatedAt: todayDate + 'T09:00:00.000Z',
      },
    ],
    lessons: [
      {
        id: 'les-petg-bore',
        sourceIssueId: 'iss-bracket-bore',
        title: 'Add +0.5 mm to +1.0 mm bore clearance on vertical PETG holes',
        rule: 'Before printing full structural brackets in PETG, print an 18×18 mm tolerance coupon to verify shaft/bearing slip fit.',
        tags: ['PETG', 'Prusa MK4', 'bracket', 'bore'],
        createdAt: todayDate,
      },
      {
        id: 'les-lipo-buck',
        title: 'Isolate ESP32-S3 logic rail from motor inductive spikes',
        rule: 'Always add a 470 µF electrolytic capacitor near the motor driver VM pin and power the MCU via a dedicated buck converter.',
        tags: ['ESP32-S3', 'TB6612FNG', 'power', 'LiPo'],
        createdAt: fiveDaysAgo,
      },
    ],
    skillRatings: [
      { skill: 'ESP32-S3', rating: 'confident' },
      { skill: 'PID Control', rating: 'comfortable' },
      { skill: '3D Print Tolerances', rating: 'learning' },
      { skill: 'OpenSCAD Parametric CAD', rating: 'learning' },
    ],
    coachPrivate: true,
  };
}
