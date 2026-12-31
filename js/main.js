// js/main.js - Main game module
import * as THREE from "three";
import { MapLoader, preloadBillboardTexture, applyPhase1Fixes, adjustJunctionVertexZ } from "./map.js";
import { createUI } from "./ui.js";
import { createNPC, createHumanoidNPC, animateNPC, setBaseY } from "./npc.js";
import { CinematicCameraSystem } from "./cinematicCamera.js";
import { createCameraMenu } from "./cameraMenu.js";
import { TollPlazaManager } from "./tollPlaza.js";
import { createBus, loadNpcSkinList, preloadNpcSkinTextures, BUS_DIMENSIONS } from "./bus.js";
import { createBusInterior, createBusInterior34, optimizeInteriorLights, migrateInteriorCockpit } from "./interior.js";
import { CameraSystem, PASSENGER_SEATS, PASSENGER_SEATS_34 } from "./camera.js";
import { createAudioSystem } from "./audio.js";
import { createMusicPlayer } from "./music.js";
import { LightingSystem, LIGHTING_QUALITY_PRESETS } from "./lighting.js";
import { TravelClock } from "./TravelClock.js";
import { createPassengerSystem } from "./passenger.js";
import { createTrafficManager } from "./traffic/TrafficManager.js";
import { prewarmVehicleTemplates, createVehicleMaterialWarmupGroup } from "./npc_vehicles.js";
import { TrafficDebug } from "./traffic/TrafficDebug.js";
import { initEndermanEasterEgg, updateEnderman } from "./enderman.js";
import { initInputManager } from "./inputManager.js";
import { getTravelDirection, setTravelDirection, getTravelRoute, setTravelRoute, VALID_ROUTES, getMoney, addMoney, FARE_PER_PASSENGER, getFuel, setFuel, addFuel, consumeFuel, flushFuel, FUEL_CAPACITY, FUEL_PER_KM, FUEL_PRICE, RESCUE_FEE, getTripSave, setTripSave, clearTripSave } from "./economy.js";
import { formatMoney } from "./utils.js";
import { createCSGTManager } from "./csgt.js";
import { CollisionSystem } from "./collisionSystem.js";
import { updatePhysicsState, PHYSICS_STATE, registerImpact, computeYawRate, updateRoadRoughness, applySurfaceFromSegment, computeVehicleMass, computeVehicleForces, rectContactMTV, computeEnginePower, configureVehicleGeometry, selectGear, resetPhysicsState } from "./physics_step.js";

// Game state variables
let renderer, scene, camera, canvas, map, lighting, npc, bus, interior, passengerSystem, trafficManager, trafficDebug, ui, cameraSystem;
let driverNPCAnim = null, assistantNPCAnim = null;
let cinematicCamera = null, cameraMenu = null, tollPlazaManager = null;
let baseStreetLamps = [], lastRoadLamps = null;
let travelClock = null;
const clock = new THREE.Clock();
let gameState = "menu", paused = false;
let renderReady = false;
let _lastFinalizedProgramCount = 0;

// Input tracking - simplified for new requirements
let ctrlPressed = false;
let shiftHeldPhysical = false;
let cKeyPressed = false;
let kHoldActive = false;
let cameraComboActive = false;
let cameraComboStartTime = 0;

// Map numpad codes to camera types (Ctrl+Numpad)
const numpadToCamera = {
    'Numpad1': 'cabin',
    'Numpad2': 'passenger', 
    'Numpad3': 'outside'
};

// Track pressed keys
const keysPressed = new Map();

// Door state
let doorTarget = 0; // 0 = closed, 1 = open

// LED tracking
let ledChordUsed = false;
const LED_GROUP_NAMES = ["ceiling", "trim", "exterior", "body", "cabin"];

// Camera combo timeout handling
function checkCameraCombo(now) {
    if (cameraComboActive && now - cameraComboStartTime > 1500) {
        cameraComboActive = false;
        ui?.toast("[icon:info] Đã hủy chọn chức năng camera");
    }
}

// DOOR HANDLING - C key (single press toggle)
function toggleDoor() {
    doorTarget = doorTarget === 0 ? 1 : 0;
    if (bus) {
        bus.doorOpen = doorTarget === 1;
        resetDoorService();
        ui?.toast(`[icon:door] Cửa ${doorTarget === 1 ? 'MỞ' : 'ĐÓNG'}`);
    }
}

// PASSENGER PICKUP - K key (single press, NOT hold, chống repeat)
function handlePassengerPickup() {
    if (bus && !kHoldActive) {
        kHoldActive = true;
        ui?.toast(`[icon:passenger] Đang đón khách...`);
        // Chỉ xử lý lần nhấn đầu - không yêu cầu giữ K
        if (typeof bus.handlePassenger === 'function') {
            bus.handlePassenger();
        }
    }
}

// XỬ LÔ PHÍM KEydown - chính xác theo spec
window.addEventListener("keydown", (e) => {
    const code = e.code;
    // Track Shift state (dùng để ngăn Shift+W/etc)
    shiftHeldPhysical = !!e.shiftKey;
    if (shiftHeldPhysical) {
        keysPressed.add("ShiftLeft"); keysPressed.add("ShiftRight");
    }
    
    // Track Ctrl state
    if (code === "ControlLeft" || code === "ControlRight") {
        ctrlPressed = true;
        keysPressed.add(code);
    }
    
    // Ctrl + Numpad1/2/3 → Camera menu (spec requirement)
    // Không dùng Shift+C 1.5s window như cũ
    if (ctrlPressed && code && code.startsWith("Numpad")) {
        const cameraType = numpadToCamera[code];
        if (cameraType && !cameraComboActive) {
            cameraComboActive = true;
            cameraComboStartTime = performance.now();
            ui?.toast(`[icon:info] Ctrl + ${code} → Mở menu camera ${cameraType}`);
            e.preventDefault();
            // Set timeout to cancel after 1.5s if no numpad press
            setTimeout(() => {
                if (cameraComboActive) {
                    cameraComboActive = false;
                    ui?.toast("[icon:info] Đã hủy chọn chức năng camera");
                }
            }, 1500);
        }
    }
    
    // C key → Toggle door open/close (single press)
    if (code === "KeyC") {
        e.preventDefault();
        toggleDoor();
    }
    
    // K key → Passenger pickup (single press, NOT hold)
    // K duy nhất một lần nhấn, không toggle door, chống repeat
    if (code === "KeyK" && !kHoldActive) {
        kHoldActive = true;
        ui?.toast(`[icon:passenger] Đang đón khách...`);
        // Chỉ xử lý một lần - không phải toggle, không repeat
        if (bus && typeof bus.handlePassenger === 'function') {
            bus.handlePassenger();
        }
    }
    
    // Numpad digits 1-5 cho LED group (chỉ khi đã nhấn L trước)
    if (/^Numpad[1-5]$/.test(code) && bus && keysPressed.has("KeyL")) {
        const digit = code.charCodeAt(5) - 48; // 1-5
        ledChordUsed = true;
        if (digit >= 1 && digit <= 5) {
            // toggleLedGroup(digit - 1);
        }
    }
});

// XỨ LÔ PHÍM KEYUP - reset states
window.addEventListener("keyup", (e) => {
    const code = e.code;
    
    // Reset Shift state
    shiftHeldPhysical = !!e.shiftKey;
    if (!shiftHeldPhysical && !code?.startsWith("Shift")) {
        keysPressed.delete("ShiftLeft"); keysPressed.delete("ShiftRight");
    }
    
    // Reset Ctrl state khi thả phím Ctrl
    if (code === "ControlLeft" || code === "ControlRight") {
        ctrlPressed = false;
        keysPressed.delete(code);
        cameraComboActive = false;
        ui?.toast("[icon:info] Đã hủy chọn chức năng camera");
    }
    
    // Reset K holdActive khi thả phím K (kết thúc thao tác đón khách)
    if (code === "KeyK") {
        kHoldActive = false;
        ui?.toast("[icon:passenger] Đã chấm dứt đón khách");
    }
    
    // Reset C key state khi thả phím
    if (code === "KeyC") {
        cKeyPressed = false;
    }
    
    // Xử lý release phím di chuyển
    if (code === "KeyA" || code === "KeyD") {
        // Physical steer key release - handled elsewhere
    }
});

// Helper - resolve event code từ event
function resolveEventCode(e) {
    const code = e.code;
    if (typeof code === "string" && code.length > 0 && code !== "Unidentified") return code;
    const key = e.key;
    if (key && key !== "Process" && key !== "Unidentified" && key !== "Dead") {
        if (key === "Shift" || key === "Control" || key === "Alt" || key === "Meta") {
            return key + (e.location === 2 ? "Right" : "Left");
        }
        // Map chữ cái sang KeyCODE
        const charToKey = new Map();
        for (let i = 0; i < 26; i++) {
            const up = String.fromCharCode(65 + i);
            charToKey.set(up, "Key" + up);
            charToKey.set(up.toLowerCase(), "Key" + up);
        }
        for (let i = 0; i < 10; i++) charToKey.set(String(i), "Digit" + i);
        if (charToKey.has(key)) return charToKey.get(key);
        if (charToKey.has(key.toLowerCase())) return charToKey.get(key.toLowerCase());
    }
    // Fallback: legacy keyCode mapping
    const legacy = {8:"Backspace", 9:"Tab", 13:"Enter", 16:"Shift", 17:"Control", 27:"Escape", 32:"Space"};
    if (legacy[key]) return legacy[key];
    return null;
}

// Xử lý mất focus / hidden
window.addEventListener("blur", () => { clearPressedKeys(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) clearPressedKeys(); });

function clearPressedKeys() {
    keysPressed.clear();
    shiftHeldPhysical = false;
    ledChordUsed = false;
    // Reset combo if active
    if (cameraComboActive) {
        cameraComboActive = false;
        ui?.toast("[icon:info] Đã hủy chọn chức năng camera do mất focus");
    }
}

// Khởi động game
function startGame() {
    // Khởi tạo UI
    ui = createUI({
        callbacks: {
            onGameStart: () => { console.log("Game started!"); /* Add game start logic here */ }
        }
    });

    // Main Menu Listeners
    document.getElementById('btn-new-game')?.addEventListener('click', () => {
        document.getElementById('route-picker-panel').style.display = 'flex';
    });

    document.getElementById('btn-settings-main')?.addEventListener('click', () => {
        ui.showSettings();
    });

    document.getElementById('btn-uv-skin')?.addEventListener('click', () => {
        document.getElementById('uv-skin-panel').style.display = 'block';
    });

    // Other listeners (closing panels, etc)
    document.getElementById('btn-close-route-picker')?.addEventListener('click', () => {
        document.getElementById('route-picker-panel').style.display = 'none';
    });

    document.getElementById('btn-close-uv-skin')?.addEventListener('click', () => {
        document.getElementById('uv-skin-panel').style.display = 'none';
    });
    
    document.getElementById('btn-close-settings')?.addEventListener('click', () => {
        ui.hideSettings();
    });
    
    // ... add more listeners if necessary ...
    console.log("Game menu initialized.");
}

document.addEventListener('DOMContentLoaded', startGame);
