"""Tests for admin router endpoints.

Tests:
- GET /admin/metrics - returns aggregated metrics
- GET /admin/activity - returns recent optimizations
- GET /admin/top-cargos - returns grouped cargos by count
- GET /admin/cohorts/retention - weekly retention heatmap
- GET /admin/cohorts/conversion - conversion by cohort
- GET /admin/cohorts/revenue - revenue by cohort
- GET /admin/cohorts/ltv - LTV by plan
- GET /admin/cohorts/kpis - KPIs with deltas
- GET /admin/cohorts/revenue-curve - revenue curve over time
- All endpoints require admin auth
"""

import os
import time
from unittest.mock import patch

import jwt
import pytest
from fastapi.testclient import TestClient

from main import app
from db.connection import get_db

# Test JWT secrets
TEST_JWT_SECRET = "test-secret-key-for-testing-32bytes!"
TEST_ADMIN_JWT_SECRET = "admin-dev-secret-change-in-prod"


def create_admin_token(email: str = "admin@example.com") -> str:
    """Create a valid admin JWT token (legacy - uses client auth secret)."""
    payload = {
        "sub": "admin-user-id",
        "email": email,
        "iat": int(time.time()),
        "exp": int(time.time()) + 3600,
    }
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


def create_admin_jwt_token(
    admin_id: str = "admin-123",
    email: str = "admin@example.com",
) -> str:
    """Create a valid admin JWT token (new - uses admin auth secret)."""
    payload = {
        "sub": admin_id,
        "email": email,
        "type": "access",
        "iat": int(time.time()),
        "exp": int(time.time()) + 900,  # 15 min
    }
    return jwt.encode(payload, TEST_ADMIN_JWT_SECRET, algorithm="HS256")


def create_user_token(email: str = "user@example.com") -> str:
    """Create a valid non-admin JWT token."""
    payload = {
        "sub": "regular-user-id",
        "email": email,
        "iat": int(time.time()),
        "exp": int(time.time()) + 3600,
    }
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


class MockScalar:
    """Mock that returns values in sequence for scalar() calls."""
    def __init__(self, values):
        self.values = list(values)
        self.index = 0
    
    async def __call__(self, stmt):
        if self.index < len(self.values):
            result = self.values[self.index]
            self.index += 1
            return result
        return 0


class MockExecute:
    """Mock that returns an empty result set for execute() calls."""
    async def __call__(self, stmt):
        return []


class MockSession:
    """Mock database session for testing."""
    def __init__(self, scalar_values=None):
        self.scalar = MockScalar(scalar_values or [0, 0, 0, 0])
        self._execute_result = []
    
    async def execute(self, stmt):
        return self._execute_result
    
    async def commit(self):
        pass
    
    async def rollback(self):
        pass


async def override_get_db():
    """Dependency override that returns a mock session."""
    yield MockSession([10, 50, 25, 100000])  # users, opts, completed, revenue


@pytest.fixture
def client_with_mock_db():
    """TestClient with mocked database."""
    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)
    yield client
    app.dependency_overrides.clear()


class TestAdminMetrics:
    """Tests for GET /admin/metrics."""

    def test_returns_metrics_shape(self, client_with_mock_db: TestClient):
        """Should return metrics with expected fields."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/metrics",
            headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == 200
        data = response.json()

        # Verify required fields exist
        assert "total_users" in data
        assert "total_optimizations" in data
        assert "optimizations_completed" in data
        assert "total_revenue_clp" in data
        assert "conversion_rate" in data
        assert "period" in data

    def test_metrics_default_range_30d(self, client_with_mock_db: TestClient):
        """Should default to 30d period."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/metrics",
            headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == 200
        assert response.json()["period"] == "30d"

    def test_metrics_accepts_range_param(self, client_with_mock_db: TestClient):
        """Should accept range query parameter."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/metrics?range=7d",
            headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == 200
        assert response.json()["period"] == "7d"

    def test_metrics_rejects_invalid_range(self, test_client: TestClient):
        """Should reject invalid range values."""
        token = create_admin_jwt_token()

        response = test_client.get(
            "/admin/metrics?range=invalid",
            headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == 422

    def test_metrics_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/metrics")

        assert response.status_code == 401

    def test_metrics_rejects_non_admin_jwt(self, test_client: TestClient):
        """Should return 401 for non-admin JWT (wrong secret)."""
        # User token uses different secret - will fail verification
        token = create_user_token()

        response = test_client.get(
            "/admin/metrics",
            headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == 401


class TestAdminActivity:
    """Tests for GET /admin/activity."""

    def test_returns_activity_list(self, client_with_mock_db: TestClient):
        """Should return a list of activity items."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/activity",
            headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

    def test_activity_accepts_limit(self, client_with_mock_db: TestClient):
        """Should accept limit parameter."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/activity?limit=5",
            headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == 200

    def test_activity_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/activity")

        assert response.status_code == 401


class TestAdminTopCargos:
    """Tests for GET /admin/top-cargos."""

    def test_returns_top_cargos_list(self, client_with_mock_db: TestClient):
        """Should return a list of cargo counts."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/top-cargos",
            headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

    def test_top_cargos_accepts_limit(self, client_with_mock_db: TestClient):
        """Should accept limit parameter."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/top-cargos?limit=5",
            headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == 200

    def test_top_cargos_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/top-cargos")

        assert response.status_code == 401


class TestAdminEndpointConsistency:
    """Cross-cutting tests for all admin endpoints."""

    @pytest.mark.parametrize("endpoint", [
        "/admin/metrics",
        "/admin/activity",
        "/admin/top-cargos",
    ])
    def test_endpoints_reject_without_auth(self, test_client: TestClient, endpoint: str):
        """All admin endpoints should reject unauthenticated requests."""
        response = test_client.get(endpoint)
        assert response.status_code == 401

    @pytest.mark.parametrize("endpoint", [
        "/admin/metrics",
        "/admin/activity",
        "/admin/top-cargos",
    ])
    def test_endpoints_reject_invalid_jwt(self, test_client: TestClient, endpoint: str):
        """All admin endpoints should reject invalid JWT tokens."""
        # Token signed with wrong secret
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        response = test_client.get(
            endpoint,
            headers={"Authorization": f"Bearer {bad_token}"}
        )

        assert response.status_code == 401


# =============================================================================
# NEW: JWT-BASED ADMIN AUTH ON ROUTER
# =============================================================================


class TestAdminRouterWithJwtAuth:
    """Tests for admin router using new JWT-based auth (no ADMIN_EMAILS)."""

    def test_metrics_with_admin_jwt_token(self, client_with_mock_db: TestClient):
        """Should accept admin JWT token via Authorization header."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/metrics",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert "total_users" in data

    def test_metrics_with_admin_jwt_cookie(self, client_with_mock_db: TestClient):
        """Should accept admin JWT token via admin_token cookie."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/metrics",
            cookies={"admin_token": token},
        )

        assert response.status_code == 200
        data = response.json()
        assert "total_users" in data

    def test_activity_with_admin_jwt(self, client_with_mock_db: TestClient):
        """Activity endpoint should work with admin JWT."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/activity",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        assert isinstance(response.json(), list)

    def test_top_cargos_with_admin_jwt(self, client_with_mock_db: TestClient):
        """Top cargos endpoint should work with admin JWT."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/top-cargos",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        assert isinstance(response.json(), list)

    def test_invalid_admin_jwt_raises_401(self, test_client: TestClient):
        """Invalid admin JWT should return 401."""
        # Token signed with wrong secret
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        response = test_client.get(
            "/admin/metrics",
            headers={"Authorization": f"Bearer {bad_token}"},
        )

        assert response.status_code == 401


# =============================================================================
# COHORT ENDPOINTS
# =============================================================================


class TestCohortRetention:
    """Tests for GET /admin/cohorts/retention."""

    def test_returns_retention_cohorts(self, client_with_mock_db: TestClient):
        """Should return retention cohorts list."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/cohorts/retention",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert "cohorts" in data
        assert isinstance(data["cohorts"], list)

    def test_accepts_weeks_param(self, client_with_mock_db: TestClient):
        """Should accept weeks query parameter."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/cohorts/retention?weeks=12",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200

    def test_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/cohorts/retention")

        assert response.status_code == 401


class TestCohortConversion:
    """Tests for GET /admin/cohorts/conversion."""

    def test_returns_conversion_cohorts(self, client_with_mock_db: TestClient):
        """Should return conversion cohorts list."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/cohorts/conversion",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert "cohorts" in data
        assert isinstance(data["cohorts"], list)

    def test_accepts_weeks_param(self, client_with_mock_db: TestClient):
        """Should accept weeks query parameter."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/cohorts/conversion?weeks=10",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200

    def test_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/cohorts/conversion")

        assert response.status_code == 401


class TestCohortRevenue:
    """Tests for GET /admin/cohorts/revenue."""

    def test_returns_revenue_cohorts(self, client_with_mock_db: TestClient):
        """Should return revenue cohorts list."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/cohorts/revenue",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert "cohorts" in data
        assert isinstance(data["cohorts"], list)

    def test_accepts_weeks_param(self, client_with_mock_db: TestClient):
        """Should accept weeks query parameter."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/cohorts/revenue?weeks=6",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200

    def test_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/cohorts/revenue")

        assert response.status_code == 401


class TestCohortLTV:
    """Tests for GET /admin/cohorts/ltv."""

    def test_returns_ltv_by_plan(self, client_with_mock_db: TestClient):
        """Should return LTV breakdown by plan."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/cohorts/ltv",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert "by_plan" in data
        assert isinstance(data["by_plan"], list)

    def test_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/cohorts/ltv")

        assert response.status_code == 401


class TestCohortKPIs:
    """Tests for GET /admin/cohorts/kpis."""

    def test_returns_kpis_shape(self, client_with_mock_db: TestClient):
        """Should return KPIs with expected fields."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/cohorts/kpis",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert "retention_week1" in data
        assert "retention_week1_delta" in data
        assert "retention_month1" in data
        assert "retention_month1_delta" in data
        assert "ltv_avg_clp" in data
        assert "payback_months" in data

    def test_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/cohorts/kpis")

        assert response.status_code == 401


class TestRevenueCurve:
    """Tests for GET /admin/cohorts/revenue-curve."""

    def test_returns_revenue_curve(self, client_with_mock_db: TestClient):
        """Should return revenue curve with expected shape."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/cohorts/revenue-curve",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert "curve" in data
        assert "weighted_avg_clp" in data
        assert isinstance(data["curve"], list)

    def test_accepts_days_param(self, client_with_mock_db: TestClient):
        """Should accept days query parameter."""
        token = create_admin_jwt_token()

        response = client_with_mock_db.get(
            "/admin/cohorts/revenue-curve?days=90",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200

    def test_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/cohorts/revenue-curve")

        assert response.status_code == 401


class TestCohortEndpointConsistency:
    """Cross-cutting tests for all cohort endpoints."""

    @pytest.mark.parametrize("endpoint", [
        "/admin/cohorts/retention",
        "/admin/cohorts/conversion",
        "/admin/cohorts/revenue",
        "/admin/cohorts/ltv",
        "/admin/cohorts/kpis",
        "/admin/cohorts/revenue-curve",
    ])
    def test_endpoints_reject_without_auth(self, test_client: TestClient, endpoint: str):
        """All cohort endpoints should reject unauthenticated requests."""
        response = test_client.get(endpoint)
        assert response.status_code == 401

    @pytest.mark.parametrize("endpoint", [
        "/admin/cohorts/retention",
        "/admin/cohorts/conversion",
        "/admin/cohorts/revenue",
        "/admin/cohorts/ltv",
        "/admin/cohorts/kpis",
        "/admin/cohorts/revenue-curve",
    ])
    def test_endpoints_reject_invalid_jwt(self, test_client: TestClient, endpoint: str):
        """All cohort endpoints should reject invalid JWT tokens."""
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        response = test_client.get(
            endpoint,
            headers={"Authorization": f"Bearer {bad_token}"},
        )

        assert response.status_code == 401


# =============================================================================
# LIST ENDPOINTS: USERS, OPTIMIZATIONS, PAYMENTS
# =============================================================================


class MockRowProxy:
    """Mock row that supports attribute access for SQLAlchemy results."""
    def __init__(self, data: dict):
        for key, value in data.items():
            setattr(self, key, value)


class MockResult:
    """Mock result set that iterates over rows."""
    def __init__(self, rows: list[dict]):
        self.rows = [MockRowProxy(r) for r in rows]
    
    def __iter__(self):
        return iter(self.rows)


class MockListSession:
    """Mock database session for list endpoint tests."""
    def __init__(self, total_count: int = 0, rows: list[dict] | None = None):
        self._total_count = total_count
        self._rows = rows or []
    
    async def scalar(self, stmt):
        return self._total_count
    
    async def execute(self, stmt):
        return MockResult(self._rows)
    
    async def commit(self):
        pass
    
    async def rollback(self):
        pass


class TestAdminUsersList:
    """Tests for GET /admin/users."""

    def test_returns_paginated_users(self, test_client: TestClient):
        """Should return paginated user list with expected structure."""
        from datetime import datetime
        
        mock_users = [
            {
                "id": "user-1",
                "email": "alice@example.com",
                "name": "Alice",
                "created_at": datetime(2024, 1, 15),
                "trial_used_at": datetime(2024, 1, 20),
                "opt_count": 3,
                "revenue": 15000,
            },
            {
                "id": "user-2",
                "email": "bob@example.com",
                "name": None,
                "created_at": datetime(2024, 2, 1),
                "trial_used_at": None,
                "opt_count": 0,
                "revenue": 0,
            },
        ]
        
        async def mock_get_db():
            yield MockListSession(total_count=2, rows=mock_users)
        
        app.dependency_overrides[get_db] = mock_get_db
        token = create_admin_jwt_token()
        
        try:
            response = test_client.get(
                "/admin/users",
                headers={"Authorization": f"Bearer {token}"},
            )
            
            assert response.status_code == 200
            data = response.json()
            
            # Verify response structure
            assert "data" in data
            assert "meta" in data
            assert isinstance(data["data"], list)
            assert len(data["data"]) == 2
            
            # Verify meta
            assert data["meta"]["page"] == 1
            assert data["meta"]["limit"] == 20
            assert data["meta"]["total"] == 2
            assert data["meta"]["total_pages"] == 1
            
            # Verify user item fields
            user = data["data"][0]
            assert "id" in user
            assert "email" in user
            assert "optimization_count" in user
            assert "total_revenue_clp" in user
        finally:
            app.dependency_overrides.clear()

    def test_accepts_pagination_params(self, test_client: TestClient):
        """Should accept page and limit parameters."""
        async def mock_get_db():
            yield MockListSession(total_count=50, rows=[])
        
        app.dependency_overrides[get_db] = mock_get_db
        token = create_admin_jwt_token()
        
        try:
            response = test_client.get(
                "/admin/users?page=2&limit=10",
                headers={"Authorization": f"Bearer {token}"},
            )
            
            assert response.status_code == 200
            data = response.json()
            assert data["meta"]["page"] == 2
            assert data["meta"]["limit"] == 10
            assert data["meta"]["total_pages"] == 5
        finally:
            app.dependency_overrides.clear()

    def test_filters_by_plan(self, test_client: TestClient):
        """Should accept plan filter parameter."""
        async def mock_get_db():
            yield MockListSession(total_count=0, rows=[])
        
        app.dependency_overrides[get_db] = mock_get_db
        token = create_admin_jwt_token()
        
        try:
            for plan in ["all", "paid", "free"]:
                response = test_client.get(
                    f"/admin/users?plan={plan}",
                    headers={"Authorization": f"Bearer {token}"},
                )
                assert response.status_code == 200
        finally:
            app.dependency_overrides.clear()

    def test_filters_by_search(self, test_client: TestClient):
        """Should accept search parameter."""
        async def mock_get_db():
            yield MockListSession(total_count=0, rows=[])
        
        app.dependency_overrides[get_db] = mock_get_db
        token = create_admin_jwt_token()
        
        try:
            response = test_client.get(
                "/admin/users?search=alice",
                headers={"Authorization": f"Bearer {token}"},
            )
            assert response.status_code == 200
        finally:
            app.dependency_overrides.clear()

    def test_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/users")
        assert response.status_code == 401


class TestAdminOptimizationsList:
    """Tests for GET /admin/optimizations."""

    def test_returns_paginated_optimizations(self, test_client: TestClient):
        """Should return paginated optimization list with LLM data."""
        from datetime import datetime
        from decimal import Decimal
        
        mock_opts = [
            {
                "id": "opt-1",
                "user_email": "alice@example.com",
                "cargo": "Software Engineer",
                "empresa": "Tech Corp",
                "status": "completed",
                "score_before": 65,
                "score_after": 92,
                "tokens_input": 1500,
                "tokens_output": 800,
                "llm_cost_usd": Decimal("0.0025"),
                "llm_duration_ms": 3200,
                "llm_model": "gpt-4o-mini",
                "created_at": datetime(2024, 3, 15),
            },
            {
                "id": "opt-2",
                "user_email": "bob@example.com",
                "cargo": "Product Manager",
                "empresa": None,
                "status": "pending",
                "score_before": None,
                "score_after": None,
                "tokens_input": None,
                "tokens_output": None,
                "llm_cost_usd": None,
                "llm_duration_ms": None,
                "llm_model": None,
                "created_at": datetime(2024, 3, 16),
            },
        ]
        
        async def mock_get_db():
            yield MockListSession(total_count=2, rows=mock_opts)
        
        app.dependency_overrides[get_db] = mock_get_db
        token = create_admin_jwt_token()
        
        try:
            response = test_client.get(
                "/admin/optimizations",
                headers={"Authorization": f"Bearer {token}"},
            )
            
            assert response.status_code == 200
            data = response.json()
            
            # Verify response structure
            assert "data" in data
            assert "meta" in data
            assert len(data["data"]) == 2
            
            # Verify optimization item fields
            opt = data["data"][0]
            assert "id" in opt
            assert "user_email" in opt
            assert "cargo" in opt
            assert "status" in opt
            assert "tokens_input" in opt
            assert "llm_cost_usd" in opt
            assert "llm_model" in opt
        finally:
            app.dependency_overrides.clear()

    def test_accepts_pagination_params(self, test_client: TestClient):
        """Should accept page and limit parameters."""
        async def mock_get_db():
            yield MockListSession(total_count=100, rows=[])
        
        app.dependency_overrides[get_db] = mock_get_db
        token = create_admin_jwt_token()
        
        try:
            response = test_client.get(
                "/admin/optimizations?page=3&limit=25",
                headers={"Authorization": f"Bearer {token}"},
            )
            
            assert response.status_code == 200
            data = response.json()
            assert data["meta"]["page"] == 3
            assert data["meta"]["limit"] == 25
        finally:
            app.dependency_overrides.clear()

    def test_filters_by_status(self, test_client: TestClient):
        """Should accept status filter parameter."""
        async def mock_get_db():
            yield MockListSession(total_count=0, rows=[])
        
        app.dependency_overrides[get_db] = mock_get_db
        token = create_admin_jwt_token()
        
        try:
            for status in ["all", "completed", "pending", "error"]:
                response = test_client.get(
                    f"/admin/optimizations?status={status}",
                    headers={"Authorization": f"Bearer {token}"},
                )
                assert response.status_code == 200
        finally:
            app.dependency_overrides.clear()

    def test_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/optimizations")
        assert response.status_code == 401


class TestAdminPaymentsList:
    """Tests for GET /admin/payments."""

    def test_returns_paginated_payments(self, test_client: TestClient):
        """Should return paginated payment list."""
        from datetime import datetime
        
        mock_payments = [
            {
                "id": "pay-1",
                "user_email": "alice@example.com",
                "optimization_id": "opt-1",
                "amount": 4990,
                "currency": "CLP",
                "status": "authorized",
                "webpay_order": "WP-123456",
                "created_at": datetime(2024, 3, 15, 10, 30),
                "confirmed_at": datetime(2024, 3, 15, 10, 32),
            },
            {
                "id": "pay-2",
                "user_email": "bob@example.com",
                "optimization_id": "opt-2",
                "amount": 4990,
                "currency": "CLP",
                "status": "pending",
                "webpay_order": None,
                "created_at": datetime(2024, 3, 16, 14, 0),
                "confirmed_at": None,
            },
        ]
        
        async def mock_get_db():
            yield MockListSession(total_count=2, rows=mock_payments)
        
        app.dependency_overrides[get_db] = mock_get_db
        token = create_admin_jwt_token()
        
        try:
            response = test_client.get(
                "/admin/payments",
                headers={"Authorization": f"Bearer {token}"},
            )
            
            assert response.status_code == 200
            data = response.json()
            
            # Verify response structure
            assert "data" in data
            assert "meta" in data
            assert len(data["data"]) == 2
            
            # Verify payment item fields
            payment = data["data"][0]
            assert "id" in payment
            assert "user_email" in payment
            assert "optimization_id" in payment
            assert "amount" in payment
            assert "currency" in payment
            assert "status" in payment
            assert "webpay_order" in payment
        finally:
            app.dependency_overrides.clear()

    def test_accepts_pagination_params(self, test_client: TestClient):
        """Should accept page and limit parameters."""
        async def mock_get_db():
            yield MockListSession(total_count=75, rows=[])
        
        app.dependency_overrides[get_db] = mock_get_db
        token = create_admin_jwt_token()
        
        try:
            response = test_client.get(
                "/admin/payments?page=2&limit=50",
                headers={"Authorization": f"Bearer {token}"},
            )
            
            assert response.status_code == 200
            data = response.json()
            assert data["meta"]["page"] == 2
            assert data["meta"]["limit"] == 50
            assert data["meta"]["total_pages"] == 2
        finally:
            app.dependency_overrides.clear()

    def test_filters_by_status(self, test_client: TestClient):
        """Should accept status filter parameter."""
        async def mock_get_db():
            yield MockListSession(total_count=0, rows=[])
        
        app.dependency_overrides[get_db] = mock_get_db
        token = create_admin_jwt_token()
        
        try:
            for status in ["all", "authorized", "pending", "rejected"]:
                response = test_client.get(
                    f"/admin/payments?status={status}",
                    headers={"Authorization": f"Bearer {token}"},
                )
                assert response.status_code == 200
        finally:
            app.dependency_overrides.clear()

    def test_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/payments")
        assert response.status_code == 401


class TestListEndpointsConsistency:
    """Cross-cutting tests for all list endpoints."""

    @pytest.mark.parametrize("endpoint", [
        "/admin/users",
        "/admin/optimizations",
        "/admin/payments",
    ])
    def test_endpoints_reject_without_auth(self, test_client: TestClient, endpoint: str):
        """All list endpoints should reject unauthenticated requests."""
        response = test_client.get(endpoint)
        assert response.status_code == 401

    @pytest.mark.parametrize("endpoint", [
        "/admin/users",
        "/admin/optimizations",
        "/admin/payments",
    ])
    def test_endpoints_reject_invalid_jwt(self, test_client: TestClient, endpoint: str):
        """All list endpoints should reject invalid JWT tokens."""
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        response = test_client.get(
            endpoint,
            headers={"Authorization": f"Bearer {bad_token}"}
        )

        assert response.status_code == 401

    @pytest.mark.parametrize("endpoint", [
        "/admin/users",
        "/admin/optimizations",
        "/admin/payments",
    ])
    def test_endpoints_reject_invalid_limit(self, test_client: TestClient, endpoint: str):
        """All list endpoints should reject limit > 100."""
        async def mock_get_db():
            yield MockListSession(total_count=0, rows=[])
        
        app.dependency_overrides[get_db] = mock_get_db
        token = create_admin_jwt_token()
        
        try:
            response = test_client.get(
                f"{endpoint}?limit=101",
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 422
        finally:
            app.dependency_overrides.clear()


# =============================================================================
# NEW: EXTENDED METRICS ENDPOINTS TESTS
# =============================================================================


class MockExtendedSession:
    """Mock database session for extended metrics endpoints.
    
    Returns appropriate mock values for the complex queries used by:
    - /admin/metrics/overview
    - /admin/metrics/funnel
    - /admin/metrics/revenue-daily
    - /admin/metrics/latency-distribution
    - /admin/metrics/tokens-24h
    """
    def __init__(self):
        self._scalar_call_count = 0
        # Default scalar values for various counts
        self._scalar_values = [
            100,  # total_users
            50,   # paid_users
            20,   # new_30d
            30,   # active_7d
            5,    # churned
            25,   # active_60_30
            15,   # total_24h
            2,    # errors_24h
            1500.0,  # avg_duration
            10.5,    # llm_cost_24h
            8,       # llm_count_24h
            50000,   # tokens_in_24h
            25000,   # tokens_out_24h
            500000,  # revenue_30d
            100,     # total_payments_30d
            80,      # approved_30d
            10,      # rejected_30d
            5,       # pending_payments
        ]
    
    async def scalar(self, stmt):
        """Return mock scalar values."""
        if self._scalar_call_count < len(self._scalar_values):
            result = self._scalar_values[self._scalar_call_count]
            self._scalar_call_count += 1
            return result
        return 0
    
    async def execute(self, stmt):
        """Return mock execute results (empty list for simplicity)."""
        return []
    
    async def commit(self):
        pass
    
    async def rollback(self):
        pass


async def override_get_db_extended():
    """Dependency override for extended metrics tests."""
    yield MockExtendedSession()


@pytest.fixture
def client_with_extended_mock_db():
    """TestClient with mocked database for extended metrics."""
    app.dependency_overrides[get_db] = override_get_db_extended
    client = TestClient(app)
    yield client
    app.dependency_overrides.clear()


class TestMetricsOverview:
    """Tests for GET /admin/metrics/overview."""

    def test_returns_overview_shape(self, client_with_extended_mock_db: TestClient):
        """Should return overview with expected nested structure."""
        token = create_admin_jwt_token()

        response = client_with_extended_mock_db.get(
            "/admin/metrics/overview",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()

        # Verify top-level structure
        assert "users" in data
        assert "optimizations" in data
        assert "llm" in data
        assert "payments" in data

        # Verify users nested structure
        assert "total" in data["users"]
        assert "paid" in data["users"]
        assert "new_30d" in data["users"]
        assert "active_7d" in data["users"]
        assert "churn_30d" in data["users"]

        # Verify optimizations nested structure
        assert "total_24h" in data["optimizations"]
        assert "error_rate" in data["optimizations"]
        assert "avg_duration_ms" in data["optimizations"]

        # Verify llm nested structure
        assert "cost_24h_usd" in data["llm"]
        assert "cost_avg_usd" in data["llm"]
        assert "tokens_input_24h" in data["llm"]
        assert "tokens_output_24h" in data["llm"]

        # Verify payments nested structure
        assert "revenue_30d_clp" in data["payments"]
        assert "approval_rate" in data["payments"]
        assert "rejected_30d" in data["payments"]
        assert "pending" in data["payments"]

    def test_overview_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/metrics/overview")
        assert response.status_code == 401

    def test_overview_rejects_invalid_jwt(self, test_client: TestClient):
        """Should return 401 for invalid JWT."""
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        response = test_client.get(
            "/admin/metrics/overview",
            headers={"Authorization": f"Bearer {bad_token}"},
        )

        assert response.status_code == 401


class TestMetricsFunnel:
    """Tests for GET /admin/metrics/funnel."""

    def test_returns_funnel_shape(self, client_with_extended_mock_db: TestClient):
        """Should return funnel with expected fields."""
        token = create_admin_jwt_token()

        response = client_with_extended_mock_db.get(
            "/admin/metrics/funnel",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()

        # Verify funnel structure
        assert "period_days" in data
        assert "registered" in data
        assert "optimized" in data
        assert "paid" in data
        assert "conversion_register_to_optimize" in data
        assert "conversion_optimize_to_pay" in data

    def test_funnel_default_30_days(self, client_with_extended_mock_db: TestClient):
        """Should default to 30 days period."""
        token = create_admin_jwt_token()

        response = client_with_extended_mock_db.get(
            "/admin/metrics/funnel",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        assert response.json()["period_days"] == 30

    def test_funnel_accepts_days_param(self, client_with_extended_mock_db: TestClient):
        """Should accept days query parameter."""
        token = create_admin_jwt_token()

        response = client_with_extended_mock_db.get(
            "/admin/metrics/funnel?days=7",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        assert response.json()["period_days"] == 7

    def test_funnel_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/metrics/funnel")
        assert response.status_code == 401

    def test_funnel_rejects_invalid_jwt(self, test_client: TestClient):
        """Should return 401 for invalid JWT."""
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        response = test_client.get(
            "/admin/metrics/funnel",
            headers={"Authorization": f"Bearer {bad_token}"},
        )

        assert response.status_code == 401


class TestRevenueDaily:
    """Tests for GET /admin/metrics/revenue-daily."""

    def test_returns_revenue_daily_list(self, client_with_extended_mock_db: TestClient):
        """Should return a list of daily revenue items."""
        token = create_admin_jwt_token()

        response = client_with_extended_mock_db.get(
            "/admin/metrics/revenue-daily",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

    def test_revenue_daily_accepts_days_param(self, client_with_extended_mock_db: TestClient):
        """Should accept days query parameter."""
        token = create_admin_jwt_token()

        response = client_with_extended_mock_db.get(
            "/admin/metrics/revenue-daily?days=7",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200

    def test_revenue_daily_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/metrics/revenue-daily")
        assert response.status_code == 401

    def test_revenue_daily_rejects_invalid_jwt(self, test_client: TestClient):
        """Should return 401 for invalid JWT."""
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        response = test_client.get(
            "/admin/metrics/revenue-daily",
            headers={"Authorization": f"Bearer {bad_token}"},
        )

        assert response.status_code == 401


class TestLatencyDistribution:
    """Tests for GET /admin/metrics/latency-distribution."""

    def test_returns_latency_buckets(self, client_with_extended_mock_db: TestClient):
        """Should return list of latency buckets."""
        token = create_admin_jwt_token()

        response = client_with_extended_mock_db.get(
            "/admin/metrics/latency-distribution",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

        # Verify bucket structure if not empty
        if len(data) > 0:
            assert "bucket" in data[0]
            assert "count" in data[0]

    def test_latency_distribution_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/metrics/latency-distribution")
        assert response.status_code == 401

    def test_latency_distribution_rejects_invalid_jwt(self, test_client: TestClient):
        """Should return 401 for invalid JWT."""
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        response = test_client.get(
            "/admin/metrics/latency-distribution",
            headers={"Authorization": f"Bearer {bad_token}"},
        )

        assert response.status_code == 401


class TestTokens24h:
    """Tests for GET /admin/metrics/tokens-24h."""

    def test_returns_tokens_hourly(self, client_with_extended_mock_db: TestClient):
        """Should return list of hourly token usage."""
        token = create_admin_jwt_token()

        response = client_with_extended_mock_db.get(
            "/admin/metrics/tokens-24h",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)

        # Verify token structure if not empty
        if len(data) > 0:
            assert "hour" in data[0]
            assert "tokens_input" in data[0]
            assert "tokens_output" in data[0]

    def test_tokens_24h_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/metrics/tokens-24h")
        assert response.status_code == 401

    def test_tokens_24h_rejects_invalid_jwt(self, test_client: TestClient):
        """Should return 401 for invalid JWT."""
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        response = test_client.get(
            "/admin/metrics/tokens-24h",
            headers={"Authorization": f"Bearer {bad_token}"},
        )

        assert response.status_code == 401


class TestExtendedMetricsEndpointConsistency:
    """Cross-cutting tests for all extended metrics endpoints."""

    @pytest.mark.parametrize("endpoint", [
        "/admin/metrics/overview",
        "/admin/metrics/funnel",
        "/admin/metrics/revenue-daily",
        "/admin/metrics/latency-distribution",
        "/admin/metrics/tokens-24h",
    ])
    def test_endpoints_reject_without_auth(self, test_client: TestClient, endpoint: str):
        """All extended metrics endpoints should reject unauthenticated requests."""
        response = test_client.get(endpoint)
        assert response.status_code == 401

    @pytest.mark.parametrize("endpoint", [
        "/admin/metrics/overview",
        "/admin/metrics/funnel",
        "/admin/metrics/revenue-daily",
        "/admin/metrics/latency-distribution",
        "/admin/metrics/tokens-24h",
    ])
    def test_endpoints_reject_invalid_jwt(self, test_client: TestClient, endpoint: str):
        """All extended metrics endpoints should reject invalid JWT tokens."""
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        response = test_client.get(
            endpoint,
            headers={"Authorization": f"Bearer {bad_token}"},
        )

        assert response.status_code == 401

    @pytest.mark.parametrize("endpoint", [
        "/admin/metrics/overview",
        "/admin/metrics/funnel",
        "/admin/metrics/revenue-daily",
        "/admin/metrics/latency-distribution",
        "/admin/metrics/tokens-24h",
    ])
    def test_endpoints_accept_admin_jwt(self, client_with_extended_mock_db: TestClient, endpoint: str):
        """All extended metrics endpoints should accept valid admin JWT."""
        token = create_admin_jwt_token()

        response = client_with_extended_mock_db.get(
            endpoint,
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200


# =============================================================================
# LOGS ENDPOINTS
# =============================================================================


class MockScalarableCursor:
    """Mock result that supports scalars() iteration."""

    def __init__(self, items: list):
        self._items = items

    def scalars(self):
        return iter(self._items)


class MockLogRow:
    """Mock AppLog row for testing."""

    def __init__(
        self,
        id: int = 1,
        timestamp=None,
        level: str = "INFO",
        source: str = "api",
        message: str = "Test message",
        user_id: str | None = None,
        optimization_id: str | None = None,
        extra_data: dict | None = None,
        request_path: str | None = "/test",
        request_method: str | None = "GET",
        response_status: int | None = 200,
    ):
        from datetime import datetime, timezone

        self.id = id
        self.timestamp = timestamp or datetime.now(timezone.utc)
        self.level = level
        self.source = source
        self.message = message
        self.user_id = user_id
        self.optimization_id = optimization_id
        self.extra_data = extra_data
        self.request_path = request_path
        self.request_method = request_method
        self.response_status = response_status


class MockLogSession:
    """Mock database session for log endpoint testing."""

    def __init__(
        self,
        scalar_values: list | None = None,
        log_rows: list | None = None,
    ):
        self._scalar_values = list(scalar_values or [0])
        self._scalar_index = 0
        self._log_rows = log_rows or []

    async def scalar(self, stmt):
        if self._scalar_index < len(self._scalar_values):
            result = self._scalar_values[self._scalar_index]
            self._scalar_index += 1
            return result
        return 0

    async def execute(self, stmt):
        return MockScalarableCursor(self._log_rows)

    async def commit(self):
        pass

    async def rollback(self):
        pass


class TestAdminLogs:
    """Tests for GET /admin/logs."""

    def test_returns_paginated_logs(self, test_client: TestClient):
        """Should return paginated log list."""
        log_rows = [
            MockLogRow(id=1, level="INFO", message="Log 1"),
            MockLogRow(id=2, level="ERROR", message="Log 2"),
        ]

        async def override_get_db():
            yield MockLogSession(scalar_values=[2], log_rows=log_rows)

        app.dependency_overrides[get_db] = override_get_db
        token = create_admin_jwt_token()

        try:
            response = test_client.get(
                "/admin/logs",
                headers={"Authorization": f"Bearer {token}"},
            )

            assert response.status_code == 200
            data = response.json()

            assert "logs" in data
            assert "total" in data
            assert "page" in data
            assert "pages" in data
            assert data["total"] == 2
            assert data["page"] == 1
            assert len(data["logs"]) == 2
        finally:
            app.dependency_overrides.clear()

    def test_logs_level_filter(self, test_client: TestClient):
        """Should filter logs by level."""
        log_rows = [MockLogRow(id=1, level="ERROR", message="Error log")]

        async def override_get_db():
            yield MockLogSession(scalar_values=[1], log_rows=log_rows)

        app.dependency_overrides[get_db] = override_get_db
        token = create_admin_jwt_token()

        try:
            response = test_client.get(
                "/admin/logs?level=ERROR",
                headers={"Authorization": f"Bearer {token}"},
            )

            assert response.status_code == 200
            data = response.json()
            assert data["total"] == 1
            assert data["logs"][0]["level"] == "ERROR"
        finally:
            app.dependency_overrides.clear()

    def test_logs_source_filter(self, test_client: TestClient):
        """Should filter logs by source."""
        log_rows = [MockLogRow(id=1, source="optimizer", message="Opt log")]

        async def override_get_db():
            yield MockLogSession(scalar_values=[1], log_rows=log_rows)

        app.dependency_overrides[get_db] = override_get_db
        token = create_admin_jwt_token()

        try:
            response = test_client.get(
                "/admin/logs?source=optimizer",
                headers={"Authorization": f"Bearer {token}"},
            )

            assert response.status_code == 200
            data = response.json()
            assert data["total"] == 1
        finally:
            app.dependency_overrides.clear()

    def test_logs_pagination(self, test_client: TestClient):
        """Should paginate results correctly."""
        log_rows = [MockLogRow(id=i, message=f"Log {i}") for i in range(5)]

        async def override_get_db():
            yield MockLogSession(scalar_values=[100], log_rows=log_rows)

        app.dependency_overrides[get_db] = override_get_db
        token = create_admin_jwt_token()

        try:
            response = test_client.get(
                "/admin/logs?page=2&limit=10",
                headers={"Authorization": f"Bearer {token}"},
            )

            assert response.status_code == 200
            data = response.json()
            assert data["page"] == 2
            assert data["total"] == 100
            assert data["pages"] == 10
        finally:
            app.dependency_overrides.clear()

    def test_logs_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/logs")
        assert response.status_code == 401

    def test_logs_item_structure(self, test_client: TestClient):
        """Should return log items with expected fields."""
        log_rows = [
            MockLogRow(
                id=1,
                level="ERROR",
                source="api",
                message="Test error",
                user_id="user-123",
                optimization_id="opt-456",
                request_path="/test",
                request_method="POST",
                response_status=500,
            )
        ]

        async def override_get_db():
            yield MockLogSession(scalar_values=[1], log_rows=log_rows)

        app.dependency_overrides[get_db] = override_get_db
        token = create_admin_jwt_token()

        try:
            response = test_client.get(
                "/admin/logs",
                headers={"Authorization": f"Bearer {token}"},
            )

            assert response.status_code == 200
            log_item = response.json()["logs"][0]

            assert log_item["id"] == 1
            assert log_item["level"] == "ERROR"
            assert log_item["source"] == "api"
            assert log_item["message"] == "Test error"
            assert log_item["user_id"] == "user-123"
            assert log_item["optimization_id"] == "opt-456"
            assert log_item["request_path"] == "/test"
            assert log_item["request_method"] == "POST"
            assert log_item["response_status"] == 500
        finally:
            app.dependency_overrides.clear()


class TestAdminLogStats:
    """Tests for GET /admin/logs/stats."""

    def test_returns_stats_shape(self, test_client: TestClient):
        """Should return stats with expected fields."""
        # Scalar values: total_24h, errors_24h, errors_prev_24h, warnings_24h, error_hours_30d
        scalar_values = [150, 10, 5, 20, 5]

        async def override_get_db():
            yield MockLogSession(scalar_values=scalar_values, log_rows=[])

        app.dependency_overrides[get_db] = override_get_db
        token = create_admin_jwt_token()

        try:
            response = test_client.get(
                "/admin/logs/stats",
                headers={"Authorization": f"Bearer {token}"},
            )

            assert response.status_code == 200
            data = response.json()

            assert "total_24h" in data
            assert "errors_24h" in data
            assert "errors_delta" in data
            assert "warnings_24h" in data
            assert "uptime_30d" in data
        finally:
            app.dependency_overrides.clear()

    def test_stats_calculates_delta(self, test_client: TestClient):
        """Should calculate error delta percentage."""
        # errors_24h=10, errors_prev_24h=5 => delta = 100%
        scalar_values = [100, 10, 5, 15, 2]

        async def override_get_db():
            yield MockLogSession(scalar_values=scalar_values, log_rows=[])

        app.dependency_overrides[get_db] = override_get_db
        token = create_admin_jwt_token()

        try:
            response = test_client.get(
                "/admin/logs/stats",
                headers={"Authorization": f"Bearer {token}"},
            )

            assert response.status_code == 200
            data = response.json()
            assert data["errors_delta"] == 100.0
        finally:
            app.dependency_overrides.clear()

    def test_stats_calculates_uptime(self, test_client: TestClient):
        """Should calculate uptime percentage."""
        # error_hours_30d=72 => uptime = (720-72)/720 * 100 = 90%
        scalar_values = [100, 5, 5, 10, 72]

        async def override_get_db():
            yield MockLogSession(scalar_values=scalar_values, log_rows=[])

        app.dependency_overrides[get_db] = override_get_db
        token = create_admin_jwt_token()

        try:
            response = test_client.get(
                "/admin/logs/stats",
                headers={"Authorization": f"Bearer {token}"},
            )

            assert response.status_code == 200
            data = response.json()
            assert data["uptime_30d"] == 90.0
        finally:
            app.dependency_overrides.clear()

    def test_stats_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/logs/stats")
        assert response.status_code == 401


class MockVolumeRow:
    """Mock row for log volume query."""

    def __init__(self, hour, count_2xx: int, count_4xx: int, count_5xx: int):
        self.hour = hour
        self.count_2xx = count_2xx
        self.count_4xx = count_4xx
        self.count_5xx = count_5xx

    def __iter__(self):
        return iter([self.hour, self.count_2xx, self.count_4xx, self.count_5xx])


class MockVolumeSession:
    """Mock database session for volume endpoint testing."""

    def __init__(self, rows: list):
        self._rows = rows

    async def scalar(self, stmt):
        return 0

    async def execute(self, stmt):
        return self._rows

    async def commit(self):
        pass

    async def rollback(self):
        pass


class TestAdminLogVolume:
    """Tests for GET /admin/logs/volume."""

    def test_returns_volume_shape(self, test_client: TestClient):
        """Should return hourly volume breakdown."""
        from datetime import datetime

        rows = [
            MockVolumeRow(datetime(2024, 1, 1, 10, 0), 100, 5, 2),
            MockVolumeRow(datetime(2024, 1, 1, 11, 0), 150, 8, 1),
        ]

        async def override_get_db():
            yield MockVolumeSession(rows=rows)

        app.dependency_overrides[get_db] = override_get_db
        token = create_admin_jwt_token()

        try:
            response = test_client.get(
                "/admin/logs/volume",
                headers={"Authorization": f"Bearer {token}"},
            )

            assert response.status_code == 200
            data = response.json()

            assert "hourly" in data
            assert len(data["hourly"]) == 2
        finally:
            app.dependency_overrides.clear()

    def test_volume_accepts_hours_param(self, test_client: TestClient):
        """Should accept hours query parameter."""
        rows = []

        async def override_get_db():
            yield MockVolumeSession(rows=rows)

        app.dependency_overrides[get_db] = override_get_db
        token = create_admin_jwt_token()

        try:
            response = test_client.get(
                "/admin/logs/volume?hours=12",
                headers={"Authorization": f"Bearer {token}"},
            )

            assert response.status_code == 200
        finally:
            app.dependency_overrides.clear()

    def test_volume_item_structure(self, test_client: TestClient):
        """Should return volume items with expected fields."""
        from datetime import datetime

        rows = [MockVolumeRow(datetime(2024, 1, 1, 10, 0), 100, 5, 2)]

        async def override_get_db():
            yield MockVolumeSession(rows=rows)

        app.dependency_overrides[get_db] = override_get_db
        token = create_admin_jwt_token()

        try:
            response = test_client.get(
                "/admin/logs/volume",
                headers={"Authorization": f"Bearer {token}"},
            )

            assert response.status_code == 200
            item = response.json()["hourly"][0]

            assert "hour" in item
            assert "count_2xx" in item
            assert "count_4xx" in item
            assert "count_5xx" in item
            assert item["count_2xx"] == 100
            assert item["count_4xx"] == 5
            assert item["count_5xx"] == 2
        finally:
            app.dependency_overrides.clear()

    def test_volume_requires_auth(self, test_client: TestClient):
        """Should return 401 without token."""
        response = test_client.get("/admin/logs/volume")
        assert response.status_code == 401

    def test_volume_rejects_invalid_hours(self, test_client: TestClient):
        """Should reject hours outside valid range (1-24)."""
        token = create_admin_jwt_token()

        response = test_client.get(
            "/admin/logs/volume?hours=0",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == 422

        response = test_client.get(
            "/admin/logs/volume?hours=25",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == 422


class TestLogsEndpointConsistency:
    """Cross-cutting tests for all logs endpoints."""

    @pytest.mark.parametrize("endpoint", [
        "/admin/logs",
        "/admin/logs/stats",
        "/admin/logs/volume",
    ])
    def test_logs_endpoints_reject_without_auth(
        self, test_client: TestClient, endpoint: str
    ):
        """All logs endpoints should reject unauthenticated requests."""
        response = test_client.get(endpoint)
        assert response.status_code == 401

    @pytest.mark.parametrize("endpoint", [
        "/admin/logs",
        "/admin/logs/stats",
        "/admin/logs/volume",
    ])
    def test_logs_endpoints_reject_invalid_jwt(
        self, test_client: TestClient, endpoint: str
    ):
        """All logs endpoints should reject invalid JWT tokens."""
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        response = test_client.get(
            endpoint,
            headers={"Authorization": f"Bearer {bad_token}"},
        )

        assert response.status_code == 401
