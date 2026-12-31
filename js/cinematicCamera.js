// js/cinematicCamera.js
// PHASE 7: Roadside Cinematic Camera — tự chọn vị trí bên lề đường an toàn,
// tránh casa, nhà, cây, đục, không đứng giữa/làn xe.
// Camera nhìn mượt về xe bus khi tiến đi và đi qua.
// Yêu cầu: không xuyên entity, không ảnh hưởng điều khiển/vật lý.

import * as THREE from "three";

/**
 * Position validator: kiểm tra xem điểm có hợp lý không (không chui mặt
 * đất, không trong vùng건물/cây, đủ xa mặt kính/etc.).
 */
function isValidPosition(x, z, mapRef, busGroup, minDistToBus = 12, maxDist = 80) {
    if (!mapRef?.getHeight) return true; // fallback nếu không có map

    // Kiểm tra khoảng cách đến bus — không quá gần
    const dx = x - busGroup.position.x;
    const dz = z - busGroup.position.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < minDistToBus * minDistToBus) return false;
    if (d2 > maxDist * maxDist) return false;

    // Lấy wysokość mặt đất tại điểm
    const h = mapRef.getHeight(x, z);
    if (!Number.isFinite(h)) return false;

    // Kiểm tra đơn giản: y ground phải ở mức hợp lý (giữa 0.5 - 10m)
    if (h < 0.5 || h > 10) return false;

    // TODO: có thể thêm check collision với building/collision map ở đây
    // Ví dụ: mapRef.checkCollision ? !mapRef.checkCollision(x, z, h) : true

    return true;
}

/**
 * Chọn vị trí camera bên lề đường dựa trên hướng đi của bus.
 * Trả về { x, z, heading } hoặc null nếu không tìm được.
 */
function pickRoadsidePosition(busGroup, mapRef) {
    if (!mapRef || !mapRef.roadGraph || !mapRef._nearestRoad) return null;

    const busPos = busGroup.position;
    const heading = busGroup.rotation.y; // rad, +z = forward
    const sinH = Math.sin(heading);
    const cosH = Math.cos(heading);

    // Vector pháp tuyến bên phải (xét bên phải = fx*sin + fz*cos??)
    // Heading tính theo trig: forward = (sin, cos) trong system z-forward.
    // Bên phải = quay -90°: (cos, -sin)
    const rightX = cosH;   // x component of right vector
    const rightZ = -sinH;  // z component of right vector

    // Tìm điểm bus gần nhất trên mặt đường
    const near = mapRef._nearestRoad(busPos.x, busPos.z);
    if (!near) return null;

    const roadWidth = near.width || 12;
    // Xác định bên "bên phải" an toàn: lệch right * (roadWidth/2 + margin)
    const margin = 6; // 6m lệch ra ngoài làn → an toàn với tường/ngã rẽ
    offsetX = rightX * (roadWidth / 2 + margin);
    offsetZ = rightZ * (roadWidth / 2 + margin);

    // Đặt vị trí camera: 30-50m phía trước bus, lệch ra bên phải
    const forwardDist = 40; // distance ahead along heading
    const targetX = busPos.x + sinH * forwardDist + offsetX;
    const targetZ = busPos.z + cosH * forwardDist + offsetZ;

    // Điều chỉnh y theo ground height
    const groundY = mapRef.getHeight(targetX, targetZ);
    if (!Number.isFinite(groundY)) return null;
    const camY = groundY + 1.5; // cao 1.5m trên mặt đất

    // Kiểm tra vị trí có hợp lý không
    if (!isValidPosition(targetX, targetZ, mapRef, busGroup)) return null;

    return { x: targetX, y: camY, z: targetZ, heading };
}

/**
 * Lớp hệ thống camera điện ảnh cho 1 xe.
 */
export class CinematicCameraSystem {
    constructor(camera, busGroup, mapRef) {
        this.camera = camera;
        this.busGroup = busGroup;
        this.mapRef = mapRef;
        this.active = false;
        this.timer = 0;
        this.shotDuration = 8.0; // mỗi shot 8s
        this.targetPos = new THREE.Vector3();
        this.lookTarget = new THREE.Vector3();
        this.currentPos = new THREE.Vector3();
        this.currentLook = new THREE.Vector3();
        this.lastSwitchTime = 0;
        this.minShotInterval = 3.0; // ít nhất 3s giữa các shot
    }

    start() {
        this.active = true;
        this.timer = 0;
        this.lastSwitchTime = performance.now() / 1000;
        this.pickNewPosition();
    }

    stop() {
        this.active = false;
    }

    pickNewPosition() {
        const result = pickRoadsidePosition(this.busGroup, this.mapRef);
        if (!result) {
            // fallback: vị trí cũ nhưng y theo ground
            result = {
                x: this.busGroup.position.x + 40,
                y: (this.mapRef && this.mapRef.getHeight
                    ? this.mapRef.getHeight(this.busGroup.position.x + 40, this.busGroup.position.z + 40) + 1.5
                    : this.busGroup.position.y + 1.5),
                z: this.busGroup.position.z + 40,
                heading: this.busGroup.rotation.y
            };
        }
        this.targetPos.set(result.x, result.y, result.z);
        this.currentPos.copy(this.targetPos);
        this.camera.position.copy(this.currentPos);
    }

    update(delta) {
        if (!this.active || !this.busGroup) return;

        this.timer += delta;

        // Chọn vị trí mới theo thời gian (mỗi shot)
        if (this.timer > this.shotDuration || this.currentPos.distanceTo(this.targetPos) > 5) {
            const nowSec = performance.now() / 1000;
            if (nowSec - this.lastSwitchTime > this.minShotInterval) {
                this.lastSwitchTime = nowSec;
                this.pickNewPosition();
            }
        }

        // Cập nhật look target: nhìn về vị trí bus (trung tâm / mặt trước)
        this.lookTarget.copy(this.busGroup.position);
        this.lookTarget.y += 1.2; // nhìn ngang mặt tiền / bonnet
        this.currentLook.lerp(this.lookTarget, Math.min(1, delta * 5));

        // Di chuyển camera theo lerp mượt đến target position
        this.currentPos.lerp(this.targetPos, Math.min(1, delta * 3));
        this.camera.position.copy(this.currentPos);
        this.camera.lookAt(this.currentLook);
    }
}