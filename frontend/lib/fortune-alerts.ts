import { apiFetch } from "@/lib/api"

export type FortuneAlertKind = "daily" | "2027"

export async function fetchFortuneAlert(kind: FortuneAlertKind): Promise<boolean | null> {
  try {
    const res = await apiFetch("/api/fortune/alerts", { cache: "no-store" })
    const json = await res.json().catch(() => ({}))
    return res.ok && json.success ? Boolean(json.alerts?.[kind]) : null
  } catch {
    return null
  }
}

export async function stopFortuneAlert(kind: FortuneAlertKind) {
  const res = await apiFetch(`/api/fortune/alerts/${kind}`, { method: "DELETE" })
  return res.ok
}
