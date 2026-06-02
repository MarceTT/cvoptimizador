/**
 * Admin API client for fetching dashboard metrics, activity, and top cargos.
 *
 * All requests go through Next.js API routes that verify admin cookies
 * and proxy to the Python backend.
 */

export interface AdminMetrics {
  total_users: number
  total_optimizations: number
  optimizations_completed: number
  total_revenue_clp: number
  conversion_rate: number
  period: string
}

export interface ActivityItem {
  id: string
  user_email: string | null
  cargo: string | null
  score_before: number | null
  score_after: number | null
  created_at: string
}

export interface TopCargoItem {
  cargo: string
  count: number
}

export type DateRange = "24h" | "7d" | "30d" | "90d"

// Overview metrics (complete KPIs)
export interface OverviewMetrics {
  users: {
    total: number
    paid: number
    new_30d: number
    active_7d: number
    churn_30d: number
  }
  optimizations: {
    total_24h: number
    error_rate: number
    avg_duration_ms: number | null
  }
  llm: {
    cost_24h_usd: number
    cost_avg_usd: number
    tokens_input_24h: number
    tokens_output_24h: number
  }
  payments: {
    revenue_30d_clp: number
    approval_rate: number
    rejected_30d: number
    pending: number
  }
}

// Funnel metrics
export interface FunnelMetrics {
  period_days: number
  registered: number
  optimized: number
  paid: number
  conversion_register_to_optimize: number
  conversion_optimize_to_pay: number
}

// Daily revenue for charts
export interface RevenueDailyItem {
  date: string
  revenue_clp: number
  transaction_count: number
}

// =============================================================================
// EXTENDED TYPES FOR OPTIMIZATIONS PAGE
// =============================================================================

export interface OptimizationMetrics {
  total_24h: number
  error_rate: number
  avg_duration_ms: number | null
}

export interface LLMMetrics {
  cost_24h_usd: number
  cost_avg_usd: number
  tokens_input_24h: number
  tokens_output_24h: number
}

export interface OverviewResponse {
  users: {
    total: number
    paid: number
    new_30d: number
    active_7d: number
    churn_30d: number
  }
  optimizations: OptimizationMetrics
  llm: LLMMetrics
  payments: {
    revenue_30d_clp: number
    approval_rate: number
    rejected_30d: number
    pending: number
  }
}

export interface PaginatedMeta {
  page: number
  limit: number
  total: number
  total_pages: number
}

export interface OptimizationListItem {
  id: string
  user_email: string | null
  cargo: string | null
  empresa: string | null
  status: string
  score_before: number | null
  score_after: number | null
  tokens_input: number | null
  tokens_output: number | null
  llm_cost_usd: number | null
  llm_duration_ms: number | null
  llm_model: string | null
  created_at: string
}

export interface OptimizationListResponse {
  data: OptimizationListItem[]
  meta: PaginatedMeta
}

export interface LatencyBucket {
  bucket: string
  count: number
}

export interface TokensHourly {
  hour: string
  tokens_input: number
  tokens_output: number
}

export type UserPlan = "mensual" | "semestral" | "por_uso" | "gratis"
export type UserStatus = "active" | "suspended"

export interface AdminUser {
  id: string
  email: string
  name: string
  created_at: string
  plan: UserPlan
  optimization_count: number
  total_revenue_clp: number
  last_activity: string
  status: UserStatus
}

export interface AdminUsersResponse {
  users: AdminUser[]
  total: number
  page: number
  pages: number
}

export interface FetchUsersParams {
  plan?: UserPlan | "all"
  search?: string
  page?: number
  limit?: number
}

// =============================================================================
// PAYMENTS TYPES
// =============================================================================

export type PaymentStatus = "approved" | "pending" | "rejected"
export type PaymentType = "mensual" | "semestral" | "por_uso"

export interface PaymentListItem {
  id: string
  order_id: string
  user_email: string
  user_name: string
  type: PaymentType
  amount_clp: number
  status: PaymentStatus
  webpay_token: string | null
  created_at: string
}

export interface PaymentListResponse {
  data: PaymentListItem[]
  meta: PaginatedMeta
}

export interface FetchPaymentsParams {
  status?: PaymentStatus | "all"
  search?: string
  page?: number
  limit?: number
}

export interface RevenueDailyByType {
  date: string
  mensual: number
  semestral: number
  por_uso: number
}

/**
 * Fetch admin metrics via Next.js API proxy.
 * Auth is verified server-side via cookies.
 */
export async function fetchAdminMetrics(
  range: DateRange = "30d"
): Promise<AdminMetrics> {
  const response = await fetch(`/api/admin/metrics?range=${range}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("No autenticado")
    }
    if (response.status === 403) {
      throw new Error("Acceso de admin requerido")
    }
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch recent activity via Next.js API proxy.
 * Auth is verified server-side via cookies.
 */
export async function fetchAdminActivity(
  limit: number = 10
): Promise<ActivityItem[]> {
  const response = await fetch(`/api/admin/activity?limit=${limit}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("No autenticado")
    }
    if (response.status === 403) {
      throw new Error("Acceso de admin requerido")
    }
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch top cargos via Next.js API proxy.
 * Auth is verified server-side via cookies.
 */
export async function fetchTopCargos(
  limit: number = 10
): Promise<TopCargoItem[]> {
  const response = await fetch(`/api/admin/top-cargos?limit=${limit}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("No autenticado")
    }
    if (response.status === 403) {
      throw new Error("Acceso de admin requerido")
    }
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch overview metrics (complete KPIs).
 * Auth is verified server-side via cookies.
 */
export async function fetchOverviewMetrics(): Promise<OverviewMetrics> {
  const response = await fetch("/api/admin/metrics/overview", {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("No autenticado")
    }
    if (response.status === 403) {
      throw new Error("Acceso de admin requerido")
    }
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch funnel metrics.
 * Auth is verified server-side via cookies.
 */
export async function fetchFunnelMetrics(
  days: number = 30
): Promise<FunnelMetrics> {
  const response = await fetch(`/api/admin/metrics/funnel?days=${days}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("No autenticado")
    }
    if (response.status === 403) {
      throw new Error("Acceso de admin requerido")
    }
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch daily revenue for charts.
 * Auth is verified server-side via cookies.
 */
export async function fetchRevenueDaily(
  days: number = 30
): Promise<RevenueDailyItem[]> {
  const response = await fetch(`/api/admin/metrics/revenue-daily?days=${days}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("No autenticado")
    }
    if (response.status === 403) {
      throw new Error("Acceso de admin requerido")
    }
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

// =============================================================================
// EXTENDED API FUNCTIONS FOR OPTIMIZATIONS PAGE
// =============================================================================

/**
 * Fetch overview metrics (KPIs).
 * Auth is verified server-side via cookies.
 */
export async function fetchAdminOverview(): Promise<OverviewResponse> {
  const response = await fetch("/api/admin/metrics/overview", {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch paginated optimizations list.
 * Auth is verified server-side via cookies.
 */
export async function fetchAdminOptimizations(
  status: string = "all",
  page: number = 1,
  limit: number = 20
): Promise<OptimizationListResponse> {
  const params = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  })
  
  const response = await fetch(`/api/admin/optimizations?${params}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch latency distribution histogram (last 24h).
 * Auth is verified server-side via cookies.
 */
export async function fetchLatencyDistribution(): Promise<LatencyBucket[]> {
  const response = await fetch("/api/admin/metrics/latency-distribution", {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch hourly token usage (last 24h).
 * Auth is verified server-side via cookies.
 */
export async function fetchTokens24h(): Promise<TokensHourly[]> {
  const response = await fetch("/api/admin/metrics/tokens-24h", {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch admin users list via Next.js API proxy.
 * Auth is verified server-side via cookies.
 */
export async function fetchAdminUsers(
  params: FetchUsersParams = {}
): Promise<AdminUsersResponse> {
  const searchParams = new URLSearchParams()
  searchParams.set("plan", params.plan || "all")
  searchParams.set("search", params.search || "")
  searchParams.set("page", String(params.page || 1))
  searchParams.set("limit", String(params.limit || 20))

  const response = await fetch(`/api/admin/users?${searchParams.toString()}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("No autenticado")
    }
    if (response.status === 403) {
      throw new Error("Acceso de admin requerido")
    }
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

// =============================================================================
// PAYMENTS API FUNCTIONS
// =============================================================================

/**
 * Fetch paginated payments list.
 * Auth is verified server-side via cookies.
 */
export async function fetchAdminPayments(
  params: FetchPaymentsParams = {}
): Promise<PaymentListResponse> {
  const searchParams = new URLSearchParams()
  searchParams.set("status", params.status || "all")
  if (params.search) {
    searchParams.set("search", params.search)
  }
  searchParams.set("page", String(params.page || 1))
  searchParams.set("limit", String(params.limit || 20))

  const response = await fetch(`/api/admin/payments?${searchParams.toString()}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch daily revenue broken down by payment type.
 * Auth is verified server-side via cookies.
 */
export async function fetchRevenueDailyByType(
  days: number = 30
): Promise<RevenueDailyByType[]> {
  const response = await fetch(`/api/admin/metrics/revenue-daily?days=${days}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

// =============================================================================
// LOGS API TYPES & FUNCTIONS
// =============================================================================

export type LogLevel = "ERROR" | "WARN" | "INFO" | "DEBUG"

export interface LogEntry {
  id: string
  timestamp: string
  level: LogLevel
  source: string
  message: string
  user_id?: string
  metadata?: Record<string, unknown>
}

export interface LogsStats {
  total_24h: number
  errors_24h: number
  errors_delta_percent: number
  warnings_24h: number
  uptime_30d: number
  downtime_minutes: number
}

export interface LogsVolumeItem {
  hour: string
  s2xx: number
  s4xx: number
  s5xx: number
}

export interface LogsListResponse {
  data: LogEntry[]
  meta: PaginatedMeta
}

export interface FetchLogsParams {
  level?: LogLevel | "all"
  source?: string
  search?: string
  page?: number
  limit?: number
}

/**
 * Fetch paginated logs list.
 * Auth is verified server-side via cookies.
 */
export async function fetchAdminLogs(
  params: FetchLogsParams = {}
): Promise<LogsListResponse> {
  const searchParams = new URLSearchParams()
  searchParams.set("level", params.level || "all")
  if (params.source && params.source !== "all") {
    searchParams.set("source", params.source)
  }
  if (params.search) {
    searchParams.set("search", params.search)
  }
  searchParams.set("page", String(params.page || 1))
  searchParams.set("limit", String(params.limit || 50))

  const response = await fetch(`/api/admin/logs?${searchParams.toString()}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch logs stats (KPIs).
 * Auth is verified server-side via cookies.
 */
export async function fetchLogsStats(): Promise<LogsStats> {
  const response = await fetch("/api/admin/logs/stats", {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Fetch logs volume for chart (hourly breakdown).
 * Auth is verified server-side via cookies.
 */
export async function fetchLogsVolume(
  hours: number = 6
): Promise<LogsVolumeItem[]> {
  const response = await fetch(`/api/admin/logs/volume?hours=${hours}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  return response.json()
}

// =============================================================================
// COHORTS API TYPES & FUNCTIONS
// =============================================================================

export interface CohortRow {
  label: string
  n: number
  weeks: (number | null)[]
}

export interface CohortRetentionResponse {
  data: CohortRow[]
}

export interface CohortConversionResponse {
  data: CohortRow[]
}

export interface CohortRevenueResponse {
  data: CohortRow[]
}

export interface LtvPlan {
  plan: string
  ltv: number
  detail: string
  maxLtv: number
}

export interface CohortLtvResponse {
  data: LtvPlan[]
}

export interface CohortKpi {
  title: string
  value: string
  delta?: string
  unit?: string
  subtitle?: string
}

export interface CohortKpisResponse {
  data: CohortKpi[]
}

export interface RevenueCurvePoint {
  day: number
  value: number
}

export interface CohortRevenueCurveResponse {
  data: RevenueCurvePoint[]
}

// Helper to transform backend cohort format (w0, w1, ...) to frontend format (weeks: [...])
interface BackendCohortItem {
  cohort: string
  n: number
  w0: number | null
  w1: number | null
  w2: number | null
  w3: number | null
  w4: number | null
  w5: number | null
}

function transformCohortData(items: BackendCohortItem[]): CohortRow[] {
  return (items ?? []).map(item => ({
    cohort: item.cohort,
    n: item.n,
    weeks: [item.w0, item.w1, item.w2, item.w3, item.w4, item.w5],
  }))
}

/**
 * Fetch cohort retention heatmap data.
 * Transforms backend { cohorts: [...] } to { data: [...] }.
 */
export async function fetchCohortRetention(): Promise<CohortRetentionResponse> {
  const response = await fetch("/api/admin/cohorts/retention", {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  const raw = await response.json() as { cohorts: BackendCohortItem[] }
  return { data: transformCohortData(raw.cohorts) }
}

/**
 * Fetch cohort conversion rates.
 * Transforms backend { cohorts: [...] } to { data: [...] }.
 */
export async function fetchCohortConversion(): Promise<CohortConversionResponse> {
  const response = await fetch("/api/admin/cohorts/conversion", {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  const raw = await response.json() as { cohorts: BackendCohortItem[] }
  return { data: transformCohortData(raw.cohorts) }
}

/**
 * Fetch cohort revenue accumulation.
 * Transforms backend { cohorts: [...] } to { data: [...] }.
 */
export async function fetchCohortRevenue(): Promise<CohortRevenueResponse> {
  const response = await fetch("/api/admin/cohorts/revenue", {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  const raw = await response.json() as { cohorts: BackendCohortItem[] }
  return { data: transformCohortData(raw.cohorts) }
}

/**
 * Fetch LTV breakdown by plan.
 * Transforms backend { by_plan: [...] } to { data: [...] }.
 */
export async function fetchCohortLtv(): Promise<CohortLtvResponse> {
  const response = await fetch("/api/admin/cohorts/ltv", {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  const raw = await response.json() as { by_plan: LtvPlan[] }
  return { data: raw.by_plan ?? [] }
}

/**
 * Fetch cohort KPIs with deltas.
 * Transforms backend flat response to array format for UI.
 */
export async function fetchCohortKpis(): Promise<CohortKpisResponse> {
  const response = await fetch("/api/admin/cohorts/kpis", {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  // Backend returns flat object, transform to array for UI
  const raw = await response.json() as {
    retention_week1: number
    retention_week1_delta: number
    retention_month1: number
    retention_month1_delta: number
    ltv_avg_clp: number
    payback_months: number
  }

  const data: CohortKpi[] = [
    {
      title: "RETENCIÓN SEMANA 1",
      value: `${raw.retention_week1.toFixed(0)}%`,
      delta: `${raw.retention_week1_delta >= 0 ? "+" : ""}${raw.retention_week1_delta.toFixed(1)}pp`,
    },
    {
      title: "RETENCIÓN MES 1",
      value: `${raw.retention_month1.toFixed(0)}%`,
      delta: `${raw.retention_month1_delta >= 0 ? "+" : ""}${raw.retention_month1_delta.toFixed(1)}pp`,
    },
    {
      title: "LTV PROMEDIO",
      value: `$${(raw.ltv_avg_clp / 1000).toFixed(1)}K`,
      unit: "CLP",
      subtitle: "weighted",
    },
    {
      title: "PAYBACK PERIOD",
      value: `${raw.payback_months.toFixed(1)}`,
      unit: "mes",
      subtitle: "CAC ÷ ARPU",
    },
  ]

  return { data }
}

/**
 * Fetch revenue curve for cohort analysis.
 * Transforms backend { curve: [...], weighted_avg_clp } to { data: [...] }.
 */
export async function fetchCohortRevenueCurve(
  days: number = 90
): Promise<CohortRevenueCurveResponse> {
  const response = await fetch(`/api/admin/cohorts/revenue-curve?days=${days}`, {
    credentials: "include",
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error("No autenticado")
    if (response.status === 403) throw new Error("Acceso de admin requerido")
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  const raw = await response.json() as { curve: Array<{ day: number; revenue_clp: number }>; weighted_avg_clp: number }
  const data: RevenueCurvePoint[] = (raw.curve ?? []).map(p => ({
    day: p.day,
    value: p.revenue_clp,
  }))
  return { data }
}
