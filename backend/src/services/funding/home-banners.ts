import { db } from "../../shared/db/require-database"

// 홈 대문(메인 쇼케이스 아래, 하단 광고 위) 덕지 펀딩 배너 저장소
// 관리자가 등록한 사진과 연결된 펀딩 프로젝트(또는 커스텀 링크)를 관리함

export interface FundingHomeBannerInput {
  projectId: string
  title: string
  subtitle: string
  badge: string
  imageUrl: string
  mobileImageUrl: string | null
  linkUrl: string | null
  sortOrder: number
  isPublished: boolean
}

export interface FundingHomeBanner extends FundingHomeBannerInput {
  id: number
  createdAt: string
  updatedAt: string
}

type Row = Record<string, any>

const fromRow = (r: Row): FundingHomeBanner => ({
  id: Number(r.id),
  projectId: r.project_id ?? "",
  title: r.title ?? "",
  subtitle: r.subtitle ?? "",
  badge: r.badge ?? "",
  imageUrl: r.image_url,
  mobileImageUrl: r.mobile_image_url || null,
  linkUrl: r.link_url || null,
  sortOrder: Number(r.sort_order ?? 0),
  isPublished: Boolean(r.is_published),
  createdAt: r.created_at.toISOString(),
  updatedAt: r.updated_at.toISOString(),
})

let tableReady: Promise<void> | null = null

function ensureTable() {
  if (!tableReady) {
    tableReady = db()
      .query(`
        CREATE TABLE IF NOT EXISTS funding.home_banners (
          id BIGSERIAL PRIMARY KEY,
          project_id TEXT NOT NULL DEFAULT '',
          title TEXT NOT NULL DEFAULT '',
          subtitle TEXT NOT NULL DEFAULT '',
          badge TEXT NOT NULL DEFAULT '',
          image_url TEXT NOT NULL,
          mobile_image_url TEXT,
          link_url TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          is_published BOOLEAN NOT NULL DEFAULT true,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `)
      .then(() => undefined)
      .catch((err) => {
        tableReady = null
        throw err
      })
  }
  return tableReady
}

const isSafeUrl = (u: string) => u.startsWith("https://") || u.startsWith("http://") || u.startsWith("/")

export function validateHomeBanner(
  body: Record<string, unknown>,
  base?: FundingHomeBannerInput
): { ok: true; value: FundingHomeBannerInput } | { ok: false; errors: string[] } {
  const errors: string[] = []
  const pickStr = (k: keyof FundingHomeBannerInput, fallback = "") =>
    body[k] === undefined ? (base ? String(base[k] ?? fallback) : fallback) : String(body[k] ?? "").trim()

  const projectId = pickStr("projectId").slice(0, 120)
  const title = pickStr("title").slice(0, 120)
  const subtitle = pickStr("subtitle").slice(0, 300)
  const badge = pickStr("badge").slice(0, 40)
  const imageUrl = pickStr("imageUrl").slice(0, 1000)
  const rawMobile = body.mobileImageUrl === undefined ? base?.mobileImageUrl ?? null : String(body.mobileImageUrl ?? "").trim() || null
  const rawLink = body.linkUrl === undefined ? base?.linkUrl ?? null : String(body.linkUrl ?? "").trim() || null
  const sortOrderRaw = body.sortOrder === undefined ? base?.sortOrder ?? 0 : Number(body.sortOrder)
  const sortOrder = Number.isFinite(sortOrderRaw) ? Math.trunc(sortOrderRaw) : 0
  const isPublished = body.isPublished === undefined ? base?.isPublished ?? true : Boolean(body.isPublished)

  if (!imageUrl || !isSafeUrl(imageUrl)) {
    errors.push("대표 사진을 등록해주세요.")
  }
  if (rawMobile && !isSafeUrl(rawMobile)) {
    errors.push("모바일 사진 주소가 올바르지 않습니다.")
  }
  if (rawLink && !isSafeUrl(rawLink)) {
    errors.push("이동 주소는 https:// 또는 / 로 시작해야 합니다.")
  }

  if (errors.length) return { ok: false, errors }
  return {
    ok: true,
    value: {
      projectId,
      title,
      subtitle,
      badge,
      imageUrl,
      mobileImageUrl: rawMobile ? rawMobile.slice(0, 1000) : null,
      linkUrl: rawLink ? rawLink.slice(0, 1000) : null,
      sortOrder,
      isPublished,
    },
  }
}

export const homeBanners = {
  async list(includeUnpublished: boolean): Promise<FundingHomeBanner[]> {
    await ensureTable()
    const { rows } = await db().query(
      `SELECT * FROM funding.home_banners WHERE ($1 OR is_published) ORDER BY sort_order ASC, id DESC`,
      [includeUnpublished]
    )
    return rows.map(fromRow)
  },

  async get(id: number): Promise<FundingHomeBanner | null> {
    await ensureTable()
    const { rows } = await db().query(`SELECT * FROM funding.home_banners WHERE id = $1`, [id])
    return rows[0] ? fromRow(rows[0]) : null
  },

  async create(input: FundingHomeBannerInput): Promise<FundingHomeBanner> {
    await ensureTable()
    const { rows } = await db().query(
      `INSERT INTO funding.home_banners
        (project_id, title, subtitle, badge, image_url, mobile_image_url, link_url, sort_order, is_published)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        input.projectId,
        input.title,
        input.subtitle,
        input.badge,
        input.imageUrl,
        input.mobileImageUrl,
        input.linkUrl,
        input.sortOrder,
        input.isPublished,
      ]
    )
    return fromRow(rows[0])
  },

  async update(id: number, input: FundingHomeBannerInput): Promise<FundingHomeBanner | null> {
    await ensureTable()
    const { rows } = await db().query(
      `UPDATE funding.home_banners
       SET project_id = $2,
           title = $3,
           subtitle = $4,
           badge = $5,
           image_url = $6,
           mobile_image_url = $7,
           link_url = $8,
           sort_order = $9,
           is_published = $10,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        id,
        input.projectId,
        input.title,
        input.subtitle,
        input.badge,
        input.imageUrl,
        input.mobileImageUrl,
        input.linkUrl,
        input.sortOrder,
        input.isPublished,
      ]
    )
    return rows[0] ? fromRow(rows[0]) : null
  },

  async delete(id: number): Promise<boolean> {
    await ensureTable()
    const { rowCount } = await db().query(`DELETE FROM funding.home_banners WHERE id = $1`, [id])
    return (rowCount ?? 0) > 0
  },
}
