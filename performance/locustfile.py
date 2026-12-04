"""
Locust load test for CrackIt API performance SLAs:
- Dashboard metrics endpoint: <= 3000 ms (3s)
- Standard REST endpoints: <= 500 ms

Run example:
  AUTH_TOKEN=<jwt> locust -f performance/locustfile.py --host http://127.0.0.1:8000 --headless -u 25 -r 5 -t 1m
"""
import os
from locust import HttpUser, between, task


class CrackItUser(HttpUser):
    wait_time = between(0.5, 1.5)

    def on_start(self):
        token = os.getenv("AUTH_TOKEN", "").strip()
        self.auth_headers = {"Authorization": f"Bearer {token}"} if token else {}

    @task(3)
    def health_check(self):
        with self.client.get("/health", catch_response=True, name="REST /health") as resp:
            if resp.status_code != 200:
                resp.failure(f"Unexpected status {resp.status_code}")
            elif resp.elapsed.total_seconds() * 1000 > 500:
                resp.failure(f"REST /health exceeded 500ms SLA: {resp.elapsed.total_seconds() * 1000:.1f}ms")

    @task(2)
    def dashboard_metrics(self):
        if not self.auth_headers:
            return
        with self.client.get(
            "/dashboard/metrics?days=30",
            headers=self.auth_headers,
            catch_response=True,
            name="Dashboard /dashboard/metrics",
        ) as resp:
            if resp.status_code != 200:
                resp.failure(f"Unexpected status {resp.status_code}")
            elif resp.elapsed.total_seconds() * 1000 > 3000:
                resp.failure(f"Dashboard exceeded 3s SLA: {resp.elapsed.total_seconds() * 1000:.1f}ms")

    @task(3)
    def rest_list_endpoints(self):
        if not self.auth_headers:
            return
        for path in (
            "/subjects?limit=20&offset=0",
            "/domains?limit=20&offset=0",
            "/reports?limit=20&offset=0",
            "/notifications?limit=20&offset=0",
        ):
            with self.client.get(path, headers=self.auth_headers, catch_response=True, name=f"REST {path.split('?')[0]}") as resp:
                if resp.status_code != 200:
                    resp.failure(f"Unexpected status {resp.status_code}")
                elif resp.elapsed.total_seconds() * 1000 > 500:
                    resp.failure(f"REST {path} exceeded 500ms SLA: {resp.elapsed.total_seconds() * 1000:.1f}ms")
