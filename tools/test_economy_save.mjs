// tools/test_economy_save.mjs
// Kiểm chứng snapshot chuyến đi (economy.js) chạy bằng Node thuần.
// Repo không có package.json -> js/economy.js là ESM nhưng Node coi .js là CJS.
// Giải pháp: đọc source rồi import qua data: URL, stub localStorage. Không sửa
// code game để phục vụ test.
import fs from "node:fs";
import path from "node:path";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
};

const src = fs.readFileSync(path.join(process.cwd(), "js", "economy.js"), "utf8");
const E = await import("data:text/javascript," + encodeURIComponent(src));

let total = 0, failed = 0;
const check = (name, cond, detail = "") => {
  total++;
  if (!cond) failed++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  " + detail}`);
};

const TRIP_KEY = "busdrivevn_trip";
const valid = {
  routeId: "mien_tay_route_reverse", direction: "south",
  x: 123.5, y: 4.2, z: -987.25, heading: 1.57,
  absoluteMinutes: 905, elapsedMinutes: 65, distanceM: 42000, routeIndex: 17
};

check("setTripSave chấp nhận snapshot hợp lệ", E.setTripSave(valid) === true);
const got = E.getTripSave();
check("getTripSave roundtrip đúng tuyến/chiều", got?.routeId === valid.routeId && got?.direction === valid.direction,
  JSON.stringify(got));
check("getTripSave roundtrip đúng toạ độ/giờ", got?.x === valid.x && got?.z === valid.z && got?.absoluteMinutes === valid.absoluteMinutes,
  JSON.stringify(got));
check("snapshot ghi version 2", JSON.parse(store.get(TRIP_KEY)).version === 2);
check("setTripSave chặn tuyến lạ", E.setTripSave({ ...valid, routeId: "route_hao" }) === false);
check("setTripSave chặn chiều lạ", E.setTripSave({ ...valid, direction: "east" }) === false);
check("setTripSave chặn NaN", E.setTripSave({ ...valid, x: NaN }) === false);

// --- migration v1: KHÔNG đoán tuyến, xoá snapshot cũ ---
const v1 = { ...valid };
delete v1.routeId;
v1.version = 1;
store.set(TRIP_KEY, JSON.stringify(v1));
check("snapshot v1 bị từ chối", E.getTripSave() === null);
check("snapshot v1 bị xoá khỏi localStorage", store.has(TRIP_KEY) === false);

// --- dữ liệu lạ / hỏng ---
store.set(TRIP_KEY, "{not-json");
check("JSON hỏng bị từ chối", E.getTripSave() === null);
store.set(TRIP_KEY, JSON.stringify({ ...valid, version: 2, distanceM: "abc" }));
check("field phi số bị từ chối", E.getTripSave() === null);
check("clearTripSave xoá sạch", E.clearTripSave() === true && store.has(TRIP_KEY) === false);

// routes[0] ổn định: fallback phải là main_route
check(" fallback tuyến = main_route (routes[0])", E.getTravelRoute() === "main_route", E.getTravelRoute());

console.log(`\n== ECONOMY SAVE: ${failed === 0 ? `TẤT CẢ ${total} CHECK PASS` : `${failed}/${total} FAIL`} ==`);
process.exit(failed === 0 ? 0 : 1);
