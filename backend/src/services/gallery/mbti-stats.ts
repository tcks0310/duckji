import { Hono } from "hono"
import { db } from "../../shared/db/require-database"

// 사주 MBTI 트래킹·통계 API (/api/galleries/mbti/track, /api/galleries/mbti/stats)
export const mbtiStatsRoute = new Hono()

let schemaReady: Promise<void> | null = null
async function ensureMbtiSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db().query(`
        CREATE TABLE IF NOT EXISTS gallery.mbti_events (
          id BIGSERIAL PRIMARY KEY,
          event TEXT NOT NULL,
          code TEXT NOT NULL DEFAULT '',
          action TEXT NOT NULL DEFAULT '',
          meta JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_mbti_events_code ON gallery.mbti_events (code, event);
      `)
    })().catch((err) => {
      schemaReady = null
      throw err
    })
  }
  return schemaReady
}

mbtiStatsRoute.post("/track", async (c) => {
  try {
    await ensureMbtiSchema()
    const body = await c.req.json<Record<string, unknown>>().catch(() => null)
    if (!body || typeof body.event !== "string") {
      return c.json({ ok: false, error: "invalid_event" }, 400)
    }
    const event = body.event.trim().slice(0, 40)
    const code = typeof body.code === "string" ? body.code.trim().slice(0, 32) : ""
    const action = typeof body.action === "string" ? body.action.trim().slice(0, 32) : ""
    await db().query(
      `INSERT INTO gallery.mbti_events (event, code, action, meta) VALUES ($1, $2, $3, $4::jsonb)`,
      [event, code, action, JSON.stringify(body).slice(0, 2000)]
    )
    return c.json({ ok: true })
  } catch {
    return c.json({ ok: false }, 200)
  }
})

mbtiStatsRoute.get("/stats", async (c) => {
  try {
    await ensureMbtiSchema()
    const code = (c.req.query("code") || "").trim().slice(0, 32)
    if (!code) {
      return c.json({ shock: 0, relate: 0, like: 0, share: 0, complete: 0 })
    }
    const { rows } = await db().query<{ event: string; action: string; cnt: number }>(
      `SELECT event, action, COUNT(*)::int AS cnt
       FROM gallery.mbti_events
       WHERE code = $1
       GROUP BY event, action`,
      [code]
    )
    const out = { shock: 0, relate: 0, like: 0, share: 0, complete: 0 }
    for (const r of rows) {
      if (r.event === "share") out.share += Number(r.cnt)
      else if (r.event === "complete") out.complete += Number(r.cnt)
      else if (r.event === "reaction") {
        if (r.action === "shock") out.shock += Number(r.cnt)
        else if (r.action === "relate") out.relate += Number(r.cnt)
        else if (r.action === "like") out.like += Number(r.cnt)
      }
    }
    return c.json(out)
  } catch {
    return c.json({ shock: 0, relate: 0, like: 0, share: 0, complete: 0 })
  }
})
