"""Comprehensive FastAPI integration, security, RBAC, AI, and Climate Equity tests for JanSetu AI."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from server.config import BASE_DIR, Settings
from server.main import create_app


def make_test_settings(tmp_dir: Path) -> Settings:
    return Settings(
        host="127.0.0.1",
        port=8000,
        env="test",
        database_url="",
        db_path=tmp_dir / "test_jansetu.db",
        upload_dir=tmp_dir / "uploads",
        frontend_dir=BASE_DIR / "frontend",
        session_secret="test-session-secret-32-bytes-minimum",
        session_ttl_seconds=3600,
        cookie_secure=False,
        use_https=False,
        cert_file=tmp_dir / "cert.crt",
        key_file=tmp_dir / "key.key",
        gemini_api_key="",
        gemini_model="gemini-2.5-flash",
        gemini_timeout_seconds=5,
        openai_api_key="",
        whisper_model="whisper-1",
        allow_demo_reset=True,
        max_upload_bytes=1024 * 1024,
    )


class JanSetuFastApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp_dir = Path(self._tmp.name)
        self.settings = make_test_settings(self.tmp_dir)
        self.app = create_app(self.settings)
        self.client = TestClient(self.app)

    def tearDown(self) -> None:
        self.client.close()
        self._tmp.cleanup()

    def test_health_system_status_and_frontend_html(self) -> None:
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["database_mode"], "local_sqlite_demo")
        self.assertEqual(body["ai_mode"], "deterministic_demo")

        st = self.client.get("/api/system-status")
        self.assertEqual(st.status_code, 200)
        self.assertEqual(st.json()["counts"]["reports"], 10)
        self.assertGreaterEqual(st.json()["counts"]["proposals"], 4)

        root_res = self.client.get("/")
        self.assertEqual(root_res.status_code, 200)
        self.assertIn("JanSetu AI", root_res.text)
        self.assertIn("/static/js/app.js", root_res.text)

        app_js = self.client.get("/static/js/app.js")
        self.assertEqual(app_js.status_code, 200)
        self.assertIn("CitizenHubPage", app_js.text)

    def test_auth_registration_login_and_rbac(self) -> None:
        # Weak password rejected
        bad_reg = self.client.post(
            "/api/auth/register",
            json={"full_name": "Riya", "email": "riya@example.com", "password": "123"},
        )
        self.assertEqual(bad_reg.status_code, 422)

        # Register citizen
        reg = self.client.post(
            "/api/auth/register",
            json={
                "full_name": "Riya Sharma",
                "email": "riya@example.com",
                "password": "StrongPassword123!",
                "preferred_language": "hi",
                "ward_name": "Ward 21E — Laxmi Nagar",
            },
        )
        self.assertEqual(reg.status_code, 201, reg.text)
        self.assertEqual(reg.json()["user"]["role"], "citizen")

        # Duplicate email rejected
        dup = self.client.post(
            "/api/auth/register",
            json={
                "full_name": "Riya 2",
                "email": "riya@example.com",
                "password": "StrongPassword123!",
            },
        )
        self.assertEqual(dup.status_code, 409)

        # Citizen blocked from admin console & admin mutations
        self.assertEqual(self.client.get("/api/dashboard/admin").status_code, 403)
        self.assertEqual(
            self.client.patch("/api/admin/reports/1/status", json={"status": "Resolved"}).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/proposals",
                json={
                    "title": "Blocked Proposal",
                    "intervention_type": "Rain Garden",
                    "ward_name": "Ward 21E — Laxmi Nagar",
                    "locality_name": "Lane 4",
                    "latitude": 28.63,
                    "longitude": 77.27,
                    "problem_addressed": "Flooding along pedestrian lane",
                    "proposed_intervention_detail": "Build rain garden strip along lane edge",
                    "expected_ecological_benefits": "Captures storm runoff effectively",
                },
            ).status_code,
            403,
        )

    def test_report_submission_ai_preview_upload_validation_and_gps_consent(self) -> None:
        # AI preview returns explainable Climate Equity + deterministic disclaimer
        prev = self.client.post(
            "/api/ai/analyze-preview",
            json={
                "title": "Extreme waterlogging at school gate",
                "description": "Knee-deep monsoon rainwater stagnates for days on concrete pavement.",
                "category_slug": "waterlogging",
                "preferred_language": "en",
                "has_photo": True,
                "ward_vulnerability": 80.0,
            },
        )
        self.assertEqual(prev.status_code, 200, prev.text)
        prev_data = prev.json()
        self.assertEqual(prev_data["ai_processing"]["provider_mode"], "deterministic_demo")
        self.assertGreater(prev_data["climate_equity_preview"]["overall_score"], 50)

        # GPS without consent rejected
        no_consent = self.client.post(
            "/api/reports",
            data={
                "title": "Flooded lane near market",
                "description": "Standing water blocks pedestrians and causes severe inconvenience.",
                "category_slug": "waterlogging",
                "language": "en",
                "ward_name": "Ward 21E — Laxmi Nagar",
                "locality_name": "Market Road",
                "latitude": "28.6304",
                "longitude": "77.2772",
                "location_source": "gps_consented",
                "location_consent": "false",
            },
        )
        self.assertEqual(no_consent.status_code, 400)

        # Fake image upload (HTML script bytes) rejected
        bad_img = self.client.post(
            "/api/reports",
            data={
                "title": "Fake image test report",
                "description": "Testing magic byte validation on uploaded site evidence.",
                "category_slug": "waterlogging",
                "language": "en",
                "ward_name": "Ward 21E — Laxmi Nagar",
                "locality_name": "Lane 1",
                "latitude": "28.6304",
                "longitude": "77.2772",
                "location_source": "manual_map",
                "location_consent": "false",
            },
            files={"photo": ("evil.png", b"<script>alert(1)</script>", "image/png")},
        )
        self.assertEqual(bad_img.status_code, 400)

        # Valid PNG upload + Hindi report succeeds
        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"
        self.client.post(
            "/api/auth/login",
            json={"email": "citizen@jansetu.demo", "password": "CitizenDemo2026!"},
        )
        ok_rep = self.client.post(
            "/api/reports",
            data={
                "title": "लक्ष्मी नगर स्कूल के बाहर जलभराव",
                "description": "बारिश के बाद स्कूल गेट के सामने पानी भर जाता है और कोई हरित पट्टी नहीं है।",
                "category_slug": "waterlogging",
                "language": "hi",
                "ward_name": "Ward 21E — Laxmi Nagar",
                "locality_name": "School Gate Lane",
                "latitude": "28.6306",
                "longitude": "77.2774",
                "location_source": "manual_map",
                "location_consent": "false",
            },
            files={"photo": ("site.png", png_bytes, "image/png")},
        )
        self.assertEqual(ok_rep.status_code, 201, ok_rep.text)
        rep = ok_rep.json()["report"]
        self.assertEqual(len(rep["evidence"]), 1)
        ev_url = rep["evidence"][0]["url"]
        img_res = self.client.get(ev_url)
        self.assertEqual(img_res.status_code, 200)
        self.assertEqual(img_res.content, png_bytes)

        # Support endorsement increments count and updates equity score
        sup = self.client.post(f"/api/reports/{rep['id']}/support")
        self.assertEqual(sup.status_code, 200)
        self.assertEqual(sup.json()["support_count"], 2)

        # Path traversal attempt on uploads returns 400/404
        trav = self.client.get("/uploads/..%2Fserver%2Fconfig.py")
        self.assertIn(trav.status_code, (400, 404))

        # Citizen dashboard includes the newly submitted report
        dash = self.client.get("/api/dashboard/citizen")
        self.assertEqual(dash.status_code, 200)
        my_ids = [r["id"] for r in dash.json()["my_reports"]]
        self.assertIn(rep["id"], my_ids)

    def test_planner_workflow_proposal_creation_and_duplicate_vote_prevention(self) -> None:
        # Login as planner/admin
        login = self.client.post(
            "/api/auth/login",
            json={"email": "planner@jansetu.demo", "password": "PlannerDemo2026!"},
        )
        self.assertEqual(login.status_code, 200)

        admin_dash = self.client.get("/api/dashboard/admin")
        self.assertEqual(admin_dash.status_code, 200)
        self.assertEqual(admin_dash.json()["summary"]["total_reports"], 10)

        # Update report status & verify audit history
        upd = self.client.patch(
            "/api/admin/reports/1/status",
            json={"status": "In Progress", "note": "Field survey started"},
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["status"], "In Progress")
        self.assertEqual(upd.json()["status_history"][-1]["note"], "Field survey started")

        # Create new restoration proposal
        prop = self.client.post(
            "/api/proposals",
            json={
                "cluster_id": 1,
                "title": "Laxmi Nagar Sponge Rain Garden Pilot",
                "title_hi": "लक्ष्मी नगर रेन गार्डन पायलट",
                "intervention_type": "Rain Garden",
                "ward_name": "Ward 21E — Laxmi Nagar",
                "locality_name": "Vikas Marg",
                "latitude": 28.6304,
                "longitude": 77.2772,
                "problem_addressed": "Monsoon waterlogging across Vikas Marg pedestrian walkway",
                "proposed_intervention_detail": "Construct curb-cut rain gardens and permeable edge drains.",
                "expected_ecological_benefits": "Captures stormwater runoff and recharges local groundwater.",
            },
        )
        self.assertEqual(prop.status_code, 201, prop.text)
        pid = prop.json()["proposal"]["id"]

        # Vote once succeeds; second vote returns 409 Conflict
        v1 = self.client.post(f"/api/proposals/{pid}/vote", json={"rationale_note": "Needed near transit"})
        self.assertEqual(v1.status_code, 200)
        v2 = self.client.post(f"/api/proposals/{pid}/vote", json={"rationale_note": "Duplicate"})
        self.assertEqual(v2.status_code, 409)

        # Update proposal stage
        st = self.client.patch(f"/api/admin/proposals/{pid}/status", json={"status": "Pilot Approved"})
        self.assertEqual(st.status_code, 200)
        self.assertTrue(st.json()["is_official_decision"])


if __name__ == "__main__":
    unittest.main()
