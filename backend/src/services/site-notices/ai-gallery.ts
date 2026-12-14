import type { Context, Hono } from "hono"
import { db } from "../../shared/db/require-database"

// 덕지 갤러리(/ai-gallery/) 400평 3D 전시장 액자 자리 1~42 + 미니어처 유리 진열장 A(43~45)·B(46~48)
// 공개: GET /api/notices/ai-gallery, 관리자: GET /admin/ai-gallery, PUT·DELETE /admin/ai-gallery/:slot
// 표 notices.ai_gallery_artworks 는 처음 부를 때 만듦 (gallery/ecard.ts 와 같은 방식)
// 비어 있는 자리는 프론트가 기본 샘플 작품을 걸어 둠

export const AI_GALLERY_SLOTS = 48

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
    schemaReady = (async () => {
      await db().query(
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
      await db().query(
        `CREATE TABLE IF NOT EXISTS notices.ai_gallery_migrations (
           id TEXT PRIMARY KEY,
           applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
         )`
      )
      // 제약 조건을 잠시 풀고 400평 확장 1회성 마이그레이션 실행:
      // - 기존 8~21번(이인수 명장님 작품 등) → 22~35번으로 뒤로 이동
      // - 기존 22~27번(미니어처 쇼케이스 A·B) → 43~48번으로 이동
      // - 8~21번은 이터니티 멤버 사진 전용 빈칸으로 확보
      await db().query(
        `ALTER TABLE notices.ai_gallery_artworks DROP CONSTRAINT IF EXISTS ai_gallery_artworks_slot_check`
      )
      const client = await db().connect()
      try {
        await client.query("BEGIN")
        const mig = await client.query(
          `INSERT INTO notices.ai_gallery_migrations (id) VALUES ('shift_400p_v1') ON CONFLICT DO NOTHING RETURNING id`
        )
        if (mig.rows.length > 0) {
          // 임시 +100 오프셋으로 PK 충돌 없이 원자적으로 재배치
          await client.query(
            `UPDATE notices.ai_gallery_artworks SET slot = slot + 121 WHERE slot BETWEEN 22 AND 27`
          )
          await client.query(
            `UPDATE notices.ai_gallery_artworks SET slot = slot + 114 WHERE slot BETWEEN 8 AND 21`
          )
          await client.query(
            `UPDATE notices.ai_gallery_artworks SET slot = slot - 100 WHERE slot BETWEEN 122 AND 148`
          )
        }
        await client.query("COMMIT")
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {})
        throw err
      } finally {
        client.release()
      }
      await db().query(
        `ALTER TABLE notices.ai_gallery_artworks ADD CONSTRAINT ai_gallery_artworks_slot_check CHECK (slot BETWEEN 1 AND ${AI_GALLERY_SLOTS})`
      )
    })().catch((err) => {
      schemaReady = null
      throw err
    })
  }
  return schemaReady
}

const inlineImagePath = (slot: number, updatedAt: string) =>
  `/api/notices/ai-gallery/${slot}/image-data?v=${encodeURIComponent(updatedAt)}`

const fromRow = (r: any): AiGalleryArtwork => {
  const slot = Number(r.slot)
  const updatedAt = r.updated_at.toISOString()
  const rawUrl = String(r.image_url || "")
  return {
    slot,
    title: r.title,
    artist: r.artist,
    description: r.description,
    // DB에 직접 저장한 data:image 는 목록 응답을 가볍게 유지하기 위해 슬롯별 이미지 엔드포인트 경로로 내려줌
    imageUrl: rawUrl.startsWith("data:image/") ? inlineImagePath(slot, updatedAt) : rawUrl,
    updatedAt,
  }
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "")
// 이미지: data:image(DB 직접 저장, 최대 약 3MB 고화질 · CloudFront CORS 불필요) 또는 https 주소·사이트 안 경로·로컬 개발 업로드
const IMAGE_URL_RE = /^(https:\/\/|\/(?!\/)|http:\/\/localhost[:/])/
const DATA_IMAGE_RE = /^data:image\/(webp|jpeg|png|gif);base64,[A-Za-z0-9+/=]+$/
const MAX_DATA_IMAGE_CHARS = 4_000_000

function isValidImageUrl(url: string) {
  if (DATA_IMAGE_RE.test(url)) return url.length <= MAX_DATA_IMAGE_CHARS
  return IMAGE_URL_RE.test(url) && url.length <= 1000
}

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
  if (!isValidImageUrl(value.imageUrl)) errors.push("작품 이미지를 올려 주세요. (이미지 용량이 크면 자동으로 줄여 다시 올려 주세요)")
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

  // 슬롯별 고화질 이미지 다건 배치 조회 (?slots=1,2,3,4 — 최대 6개씩 묶어 동시 연결 폭주 방지)
  route.get("/ai-gallery/images-batch", async (c) => {
    const raw = (c.req.query("slots") || "")
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= AI_GALLERY_SLOTS)
      .slice(0, 6)
    if (!raw.length) return c.json({ success: true, images: {} })
    await ensureSchema()
    const { rows } = await db().query<{ slot: number; image_url: string }>(
      `SELECT slot, image_url FROM notices.ai_gallery_artworks WHERE slot = ANY($1::smallint[])`,
      [raw]
    )
    const images: Record<string, string> = {}
    for (const r of rows) {
      if (r.image_url) images[String(r.slot)] = r.image_url
    }
    c.header("Cache-Control", c.req.query("v") ? "public, max-age=31536000, immutable" : "public, max-age=60")
    return c.json({ success: true, images })
  })

  // 슬롯별 고화질 이미지 단건 조회 (목록 응답 용량 제한 회피 + 브라우저 캐시 활용)
  route.get("/ai-gallery/:slot/image-data", async (c) => {
    const slot = slotParam(c)
    if (!slot) return c.json({ success: false, error: SLOT_ERROR }, 400)
    await ensureSchema()
    const { rows } = await db().query(`SELECT image_url FROM notices.ai_gallery_artworks WHERE slot = $1`, [slot])
    if (!rows[0]?.image_url) return c.json({ success: false, error: "Not Found" }, 404)
    c.header("Cache-Control", c.req.query("v") ? "public, max-age=31536000, immutable" : "public, max-age=60")
    return c.json({ success: true, dataUrl: rows[0].image_url })
  })
}

export function mountAdminAiGallery(route: Hono, adminId: (c: Context) => string) {
  route.get("/admin/ai-gallery", async (c) => c.json({ success: true, artworks: await list() }))

  // 두 자리의 작품을 맞바꾸거나 빈 자리로 이동 (사진 재업로드 없이 DB 트랜잭션으로 즉시 교체)
  route.post("/admin/ai-gallery/swap", async (c) => {
    const body = await c.req.json<Record<string, unknown>>().catch(() => null)
    const fromSlot = Number(body?.fromSlot)
    const toSlot = Number(body?.toSlot)
    const valid = (n: number) => Number.isInteger(n) && n >= 1 && n <= AI_GALLERY_SLOTS
    if (!valid(fromSlot) || !valid(toSlot)) {
      return c.json({ success: false, error: SLOT_ERROR }, 400)
    }
    if (fromSlot === toSlot) {
      return c.json({ success: true, artworks: await list() })
    }
    await ensureSchema()
    const actor = adminId(c)
    const client = await db().connect()
    try {
      await client.query("BEGIN")
      const { rows } = await client.query(
        `SELECT slot, title, artist, description, image_url FROM notices.ai_gallery_artworks WHERE slot IN ($1, $2) FOR UPDATE`,
        [fromSlot, toSlot]
      )
      const a = rows.find((r) => Number(r.slot) === fromSlot)
      const b = rows.find((r) => Number(r.slot) === toSlot)

      if (a && b) {
        await client.query(
          `UPDATE notices.ai_gallery_artworks
           SET title = $2, artist = $3, description = $4, image_url = $5, updated_by = $6, updated_at = NOW()
           WHERE slot = $1`,
          [fromSlot, b.title, b.artist, b.description, b.image_url, actor]
        )
        await client.query(
          `UPDATE notices.ai_gallery_artworks
           SET title = $2, artist = $3, description = $4, image_url = $5, updated_by = $6, updated_at = NOW()
           WHERE slot = $1`,
          [toSlot, a.title, a.artist, a.description, a.image_url, actor]
        )
      } else if (a && !b) {
        await client.query(
          `INSERT INTO notices.ai_gallery_artworks (slot, title, artist, description, image_url, updated_by, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
          [toSlot, a.title, a.artist, a.description, a.image_url, actor]
        )
        await client.query(`DELETE FROM notices.ai_gallery_artworks WHERE slot = $1`, [fromSlot])
      } else if (!a && b) {
        await client.query(
          `INSERT INTO notices.ai_gallery_artworks (slot, title, artist, description, image_url, updated_by, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
          [fromSlot, b.title, b.artist, b.description, b.image_url, actor]
        )
        await client.query(`DELETE FROM notices.ai_gallery_artworks WHERE slot = $1`, [toSlot])
      }
      await client.query("COMMIT")
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {})
      throw err
    } finally {
      client.release()
    }
    await logAction(toSlot, "update", actor)
    return c.json({ success: true, artworks: await list() })
  })

  route.put("/admin/ai-gallery/:slot", async (c) => {
    const slot = slotParam(c)
    if (!slot) return c.json({ success: false, error: SLOT_ERROR }, 400)
    const body = await c.req.json<Record<string, unknown>>().catch(() => null)
    if (!body) return c.json({ success: false, errors: ["JSON 본문이 필요합니다."] }, 400)
    const result = validate(body)
    if (!result.ok) return c.json({ success: false, errors: result.errors }, 400)
    const v = result.value
    await ensureSchema()
    // 이미지를 바꾸지 않고 제목·설명만 수정할 때 기존 DB 이미지를 그대로 유지
    let storedImageUrl = v.imageUrl
    if (storedImageUrl.startsWith(`/api/notices/ai-gallery/${slot}/image-data`)) {
      const existing = await db().query(`SELECT image_url FROM notices.ai_gallery_artworks WHERE slot = $1`, [slot])
      if (existing.rows[0]?.image_url) storedImageUrl = existing.rows[0].image_url
    }
    const { rows } = await db().query(
      `INSERT INTO notices.ai_gallery_artworks (slot, title, artist, description, image_url, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (slot) DO UPDATE SET title = $2, artist = $3, description = $4, image_url = $5,
         updated_by = $6, updated_at = NOW()
       RETURNING *`,
      [slot, v.title, v.artist, v.description, storedImageUrl, adminId(c)]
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
