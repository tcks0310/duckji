import type { Context, Hono } from "hono"
import { db } from "../../shared/db/require-database"

// AI 덕지 갤러리(/ai-gallery/) 3D 전시장 액자 자리 1~21 (관리자 센터 › 컨텐츠 › AI 갤러리 작품)
// 공개: GET /api/notices/ai-gallery, 관리자: GET /admin/ai-gallery, PUT·DELETE /admin/ai-gallery/:slot
// 표 notices.ai_gallery_artworks 는 처음 부를 때 만듦 (gallery/ecard.ts 와 같은 방식)
// 비어 있는 자리는 프론트가 기본 샘플 작품을 걸어 둠

export const AI_GALLERY_SLOTS = 21

export interface AiGalleryArtwork {
  slot: number
  title: string
  artist: string
  description: string
  imageUrl: string
  updatedAt: string
}

let schemaReady: Promise<void> | null = null
function ensureSchema() {
  if (!schemaReady) {
    schemaReady = db()
      .query(
        `CREATE TABLE IF NOT EXISTS notices.ai_gallery_artworks (
           slot SMALLINT PRIMARY KEY CHECK (slot BETWEEN 1 AND ${AI_GALLERY_SLOTS}),
           title TEXT NOT NULL,
           artist TEXT NOT NULL DEFAULT '',
           description TEXT NOT NULL DEFAULT '',
           image_url TEXT NOT NULL,
           updated_by TEXT,
           updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
         )`
      )
      .then(() => undefined)
      .catch((err) => {
        schemaReady = null
        throw err
      })
  }
  return schemaReady
}

const fromRow = (r: any): AiGalleryArtwork => ({
  slot: Number(r.slot),
  title: r.title,
  artist: r.artist,
  description: r.description,
  imageUrl: r.image_url,
  updatedAt: r.updated_at.toISOString(),
})

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "")
// 이미지: https 주소 또는 사이트 안 경로, 로컬 개발 업로드는 http://localhost
const IMAGE_URL_RE = /^(https:\/\/|\/(?!\/)|http:\/\/localhost[:/])/

function validate(body: Record<string, unknown>) {
  const value = {
    title: str(body.title),
    artist: str(body.artist),
    description: str(body.description),
    imageUrl: str(body.imageUrl),
  }
  const errors: string[] = []
  if (!value.title || value.title.length > 80) errors.push("작품명은 1~80자여야 합니다.")
  if (value.artist.length > 60) errors.push("작가·AI 모델 이름은 60자 이하여야 합니다.")
  if (value.description.length > 600) errors.push("작품 설명은 600자 이하여야 합니다.")
  if (!IMAGE_URL_RE.test(value.imageUrl) || value.imageUrl.length > 1000) errors.push("작품 이미지를 올려 주세요.")
  return errors.length ? { ok: false as const, errors } : { ok: true as const, value }
}

const slotParam = (c: Context) => {
  const slot = Number(c.req.param("slot"))
  return Number.isInteger(slot) && slot >= 1 && slot <= AI_GALLERY_SLOTS ? slot : null
}
const SLOT_ERROR = `자리는 1~${AI_GALLERY_SLOTS} 중 하나여야 합니다.`

async function list() {
  await ensureSchema()
  const { rows } = await db().query(`SELECT * FROM notices.ai_gallery_artworks ORDER BY slot`)
  return rows.map(fromRow)
}

// 처리 이력 (target_type 제약이 있는 DB 라도 저장 자체는 막지 않도록 실패는 로그만 남김)
async function logAction(slot: number, action: "update" | "delete", adminId: string) {
  await db()
    .query(`INSERT INTO notices.admin_actions (target_type, target_id, action, admin_id) VALUES ('ai_gallery', $1, $2, $3)`, [
      slot,
      action,
      adminId,
    ])
    .catch((err) => console.warn("[ai-gallery] admin_actions log skipped:", err instanceof Error ? err.message : err))
}

// 공개 경로는 관리자 경로(requireAdmin) 앞에, 관리자 경로는 뒤에 붙여야 해서 둘로 나눔
export function mountPublicAiGallery(route: Hono) {
  route.get("/ai-gallery", async (c) => {
    c.header("Cache-Control", "public, max-age=60")
    return c.json({ success: true, artworks: await list() })
  })
}

export function mountAdminAiGallery(route: Hono, adminId: (c: Context) => string) {
  route.get("/admin/ai-gallery", async (c) => c.json({ success: true, artworks: await list() }))

  route.put("/admin/ai-gallery/:slot", async (c) => {
    const slot = slotParam(c)
    if (!slot) return c.json({ success: false, error: SLOT_ERROR }, 400)
    const body = await c.req.json<Record<string, unknown>>().catch(() => null)
    if (!body) return c.json({ success: false, errors: ["JSON 본문이 필요합니다."] }, 400)
    const result = validate(body)
    if (!result.ok) return c.json({ success: false, errors: result.errors }, 400)
    const v = result.value
    await ensureSchema()
    const { rows } = await db().query(
      `INSERT INTO notices.ai_gallery_artworks (slot, title, artist, description, image_url, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (slot) DO UPDATE SET title = $2, artist = $3, description = $4, image_url = $5,
         updated_by = $6, updated_at = NOW()
       RETURNING *`,
      [slot, v.title, v.artist, v.description, v.imageUrl, adminId(c)]
    )
    await logAction(slot, "update", adminId(c))
    return c.json({ success: true, artwork: fromRow(rows[0]) })
  })

  route.delete("/admin/ai-gallery/:slot", async (c) => {
    const slot = slotParam(c)
    if (!slot) return c.json({ success: false, error: SLOT_ERROR }, 400)
    await ensureSchema()
    await db().query(`DELETE FROM notices.ai_gallery_artworks WHERE slot = $1`, [slot])
    await logAction(slot, "delete", adminId(c))
    return c.json({ success: true })
  })
}
