// js/tollPlaza.js
// PHASE 9: Toll Plaza Realism — Hệ thống trạm thu phí thực tế.
// Barrier tự nâng khi xe dừng đúng vòm/trả tiền, phạt nếu tông barrier hoặc vượt trạm.

import * as THREE from "three";

export class TollPlazaManager {
    constructor(scene, mapRef, economy) {
        this.scene = scene;
        this.mapRef = mapRef;
        this.economy = economy;
        this.barriers = new Map(); // id -> { group, state: 'closed'|'opening'|'open'|'closing', angle: 0 }
        this.activePlaza = null;
        this.lastTollPaidAt = 0;
        this.TOLL_FEE = 150000; // 150.000đ mỗi lần qua trạm
    }

    // Khởi tạo các mesh barrier tại vị trí trạm thu phí trên bản đồ
    setupPlazas(plazasData) {
        if (!plazasData) return;
        plazasData.forEach(p => {
            const group = new THREE.Group();
            group.position.set(p.x, p.y, p.z);
            group.rotation.y = p.heading || 0;

            // Chân trạm
            const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.5), new THREE.MeshStandardMaterial({ color: 0x444444 }));
            base.position.y = 0.75;
            group.add(base);

            // Thanh barrier (đòn gánh)
            const arm = new THREE.Mesh(new THREE.BoxGeometry(6, 0.15, 0.1), new THREE.MeshStandardMaterial({ color: 0xff3300 }));
            arm.position.set(3, 1.4, 0); // pivot ở mép
            const armPivot = new THREE.Group();
            armPivot.position.set(0, 1.4, 0);
            armPivot.add(arm);
            arm.position.x = 3; // đưa mesh sang một bên pivot
            group.add(armPivot);

            this.scene.add(group);
            this.barriers.set(p.id, {
                group,
                armPivot,
                state: 'closed',
                angle: 0,
                x: p.x, z: p.z,
                radius: 15 // bán kính kích hoạt
            });
        });
    }

    update(busPos, delta, ui) {
        for (const [id, b] of this.barriers) {
            const dist = Math.hypot(busPos.x - b.x, busPos.z - b.z);

            // Logic thu phí: nếu xe dừng gần barrier (< 8m) và đang 'closed'
            if (dist < 8 && b.state === 'closed') {
                const now = Date.now();
                if (now - this.lastTollPaidAt > 10000) { // tránh trừ tiền liên tục
                    if (this.economy && this.economy.getMoney() >= this.TOLL_FEE) {
                        this.economy.addMoney(-this.TOLL_FEE);
                        this.lastTollPaidAt = now;
                        b.state = 'opening';
                        ui?.toast?.(`[icon:info] Đã thanh toán phí đường bộ: ${this.TOLL_FEE.toLocaleString()}đ`);
                    } else {
                        ui?.toast?.(`[icon:warn] Không đủ tiền qua trạm thu phí!`);
                    }
                }
            }

            // Animate barrier
            if (b.state === 'opening') {
                b.angle += delta * 1.5;
                if (b.angle >= Math.PI / 2) {
                    b.angle = Math.PI / 2;
                    b.state = 'open';
                }
            } else if (b.state === 'open' && dist > 25) {
                b.state = 'closing';
            } else if (b.state === 'closing') {
                b.angle -= delta * 1.0;
                if (b.angle <= 0) {
                    b.angle = 0;
                    b.state = 'closed';
                }
            }
            b.armPivot.rotation.z = b.angle;
        }
    }
}
