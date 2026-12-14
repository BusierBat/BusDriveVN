/**
 * Fetch satellite imagery for BusDriveVN stations.
 * Sources: Esri World Imagery (tiled) + Mapillary (street-level).
 * Output: saves images to generated/maps/satellite/<station_id>/
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const DATA_PATH = path.join(ROOT, 'generated', 'maps');
const OUTPUT_BASE = path.join(ROOT, 'generated', 'maps', 'satellite');

// 16 Class C stations (cần verify identity trước)
const CLASS_C_STATIONS = [
    { id: 'song_cau', name: 'Bến xe Sông Cầu', lat: 13.4500, lon: 109.2200 },
    { id: 'dong_hoa', name: 'Bến xe Đông Hòa', lat: 12.9800, lon: 109.3300 },
    { id: 'tuy_hoa', name: 'Bến xe Tuy Hòa', lat: 13.0800, lon: 109.3000 },
    { id: 'nam_tuy_hoa', name: 'Bến xe Nam Tuy Hòa', lat: 13.0500, lon: 109.2800 },
    { id: 'da_rang', name: 'Cầu Đà Rằng', lat: 12.8500, lon: 109.4000 },
    { id: 'deo_ca', name: 'Đèo Cả', lat: 12.7500, lon: 109.4500 },
    { id: 'ham_deo_ca', name: 'Hầm Đèo Cả', lat: 12.7300, lon: 109.4600 },
    { id: 'vung_ro', name: 'Vũng Rô', lat: 12.6500, lon: 109.5000 },
    { id: 'dai_lanh', name: 'Đại Lãnh', lat: 12.5800, lon: 109.5500 },
    { id: 'cam_lam', name: 'Bến xe Cam Lâm', lat: 12.1000, lon: 109.1500 },
    { id: 'nha_trang', name: 'Bến xe Nha Trang', lat: 12.2400, lon: 109.1900 },
    { id: 'phan_rang', name: 'Bến xe Phan Rang', lat: 11.5700, lon: 108.9900 },
    { id: 'vinh_hao', name: 'Bến xe Vĩnh Hảo', lat: 11.2000, lon: 108.8000 },
    { id: 'phan_thiet', name: 'Bến xe Phan Thiết', lat: 10.9300, lon: 108.1000 },
    { id: 'dau_giay', name: 'Bến xe Dầu Giây', lat: 10.8500, lon: 107.1500 },
    { id: 'bien_hoa', name: 'Bến xe Biên Hòa', lat: 10.9400, lon: 106.8200 },
];

// Esri World Imagery tile URL
function esriTileUrl(z, x, y) {
    return `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
}

// Convert lat/lon to tile coordinates
function latLonToTile(lat, lon, zoom) {
    const n = Math.pow(2, zoom);
    const x = Math.floor((lon + 180) / 360 * n);
    const y = Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n);
    return { x, y };
}

// Download a single tile
async function downloadTile(url, outputPath) {
    const response = await fetch(url, {
        headers: {
            'User-Agent': 'BusDriveVN/1.0 (satellite imagery fetch)'
        }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
    const buffer = await response.arrayBuffer();
    fs.writeFileSync(outputPath, Buffer.from(buffer));
}

// Fetch Esri tiles for a station
async function fetchEsriImagery(station, zoom = 18, radius = 3) {
    const { x: cx, y: cy } = latLonToTile(station.lat, station.lon, zoom);
    const stationDir = path.join(OUTPUT_BASE, station.id, 'esri');
    fs.mkdirSync(stationDir, { recursive: true });

    console.log(`[${station.id}] Fetching Esri tiles at zoom ${zoom} (${(2 * radius + 1) ** 2} tiles)`);

    for (let dx = -radius; dx <= radius; dx++) {
        for (let dy = -radius; dy <= radius; dy++) {
            const tx = cx + dx;
            const ty = cy + dy;
            const url = esriTileUrl(zoom, tx, ty);
            const filename = `z${zoom}_x${tx}_y${ty}.jpg`;
            const outputPath = path.join(stationDir, filename);

            if (fs.existsSync(outputPath)) continue;

            try {
                await downloadTile(url, outputPath);
                console.log(`  ✓ ${filename}`);
            } catch (e) {
                console.error(`  ✗ ${filename}: ${e.message}`);
            }
            // Rate limit
            await new Promise(r => setTimeout(r, 50));
        }
    }
}

// Fetch Mapillary images for a station (requires token)
async function fetchMapillaryImages(station, token) {
    if (!token) {
        console.log(`[${station.id}] Skipping Mapillary (no token)`);
        return;
    }

    const stationDir = path.join(OUTPUT_BASE, station.id, 'mapillary');
    fs.mkdirSync(stationDir, { recursive: true });

    // Search for images near station
    const searchUrl = `https://graph.mapillary.com/images?` +
        `access_token=${token}&` +
        `bbox=${station.lon - 0.005},${station.lat - 0.005},${station.lon + 0.005},${station.lat + 0.005}&` +
        `fields=id,thumb_1024_url,geometry,sequence,camera_type,captured_at&` +
        `limit=50`;

    try {
        const response = await fetch(searchUrl);
        const data = await response.json();

        if (!data.data) {
            console.log(`[${station.id}] No Mapillary images found`);
            return;
        }

        console.log(`[${station.id}] Found ${data.data.length} Mapillary images`);

        for (let i = 0; i < Math.min(data.data.length, 20); i++) {
            const img = data.data[i];
            const imgUrl = img.thumb_1024_url;
            const filename = `mapillary_${img.id}.jpg`;
            const outputPath = path.join(stationDir, filename);

            if (fs.existsSync(outputPath)) continue;

            try {
                await downloadTile(imgUrl, outputPath);
                console.log(`  ✓ ${filename}`);
            } catch (e) {
                console.error(`  ✗ ${filename}: ${e.message}`);
            }
            await new Promise(r => setTimeout(r, 100));
        }
    } catch (e) {
        console.error(`[${station.id}] Mapillary error: ${e.message}`);
    }
}

// Main
async function main() {
    const args = process.argv.slice(2);
    const stationId = args[0];
    const mapillaryToken = args[1] || process.env.MAPILLARY_TOKEN;

    if (stationId === 'all') {
        for (const station of CLASS_C_STATIONS) {
            await fetchEsriImagery(station);
            if (mapillaryToken) await fetchMapillaryImages(station, mapillaryToken);
        }
    } else if (stationId) {
        const station = CLASS_C_STATIONS.find(s => s.id === stationId);
        if (!station) {
            console.error(`Unknown station: ${stationId}`);
            console.log('Available:', CLASS_C_STATIONS.map(s => s.id).join(', '));
            process.exit(1);
        }
        await fetchEsriImagery(station);
        if (mapillaryToken) await fetchMapillaryImages(station, mapillaryToken);
    } else {
        console.log('Usage:');
        console.log('  node tools/fetch_satellite_imagery.mjs <station_id> [mapillary_token]');
        console.log('  node tools/fetch_satellite_imagery.mjs all [mapillary_token]');
        console.log('');
        console.log('Stations:', CLASS_C_STATIONS.map(s => s.id).join(', '));
        console.log('Set MAPILLARY_TOKEN env var or pass as 2nd arg.');
        process.exit(1);
    }

    console.log('Done.');
}

main().catch(e => { console.error(e); process.exit(1); });