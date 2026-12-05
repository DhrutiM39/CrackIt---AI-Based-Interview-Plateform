import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = (__ENV.BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
const AUTH_TOKEN = __ENV.AUTH_TOKEN || "";

export const options = {
  stages: [
    { duration: "15s", target: 10 },
    { duration: "30s", target: 25 },
    { duration: "15s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{endpoint:dashboard}": ["p(95)<=3000"],
    "http_req_duration{endpoint:rest}": ["p(95)<=500"],
  },
};

export default function () {
  const headers = AUTH_TOKEN
    ? { Authorization: `Bearer ${AUTH_TOKEN}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };

  // Public health check (REST <= 500ms)
  const healthRes = http.get(`${BASE_URL}/health`, { tags: { endpoint: "rest" } });
  check(healthRes, {
    "health status 200": (r) => r.status === 200,
    "health <= 500ms": (r) => r.timings.duration <= 500,
  });

  if (AUTH_TOKEN) {
    // Dashboard metrics (<= 3000ms)
    const dashRes = http.get(`${BASE_URL}/dashboard/metrics?days=30`, {
      headers,
      tags: { endpoint: "dashboard" },
    });
    check(dashRes, {
      "dashboard status 200": (r) => r.status === 200,
      "dashboard <= 3s": (r) => r.timings.duration <= 3000,
    });

    // Core REST endpoints (<= 500ms)
    for (const path of ["/subjects?limit=20&offset=0", "/domains?limit=20&offset=0", "/reports?limit=20&offset=0", "/notifications?limit=20&offset=0"]) {
      const res = http.get(`${BASE_URL}${path}`, {
        headers,
        tags: { endpoint: "rest" },
      });
      check(res, {
        [`${path} 200`]: (r) => r.status === 200,
        [`${path} <= 500ms`]: (r) => r.timings.duration <= 500,
      });
    }
  }

  sleep(1);
}
