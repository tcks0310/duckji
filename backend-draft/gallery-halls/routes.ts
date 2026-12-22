// 참고용 서버 API 초안 (실제 배포되지 않음)
// Base path: /api/gallery/halls

export interface GalleryHall {
  hallNo: 1 | 2 | 3 | 4 | 5
  name: string
  updatedAt: string
}

// GET /api/gallery/halls
// Response: { ok: true, halls: GalleryHall[] }
export async function listGalleryHalls(db: { query: (sql: string) => Promise<{ rows: Array<{ hall_no: number; name: string; updated_at: string }> }> }) {
  const { rows } = await db.query(
    `SELECT hall_no, name, updated_at FROM gallery_halls ORDER BY hall_no ASC`
  )
  return {
    ok: true,
    halls: rows.map((r) => ({
      hallNo: r.hall_no as GalleryHall["hallNo"],
      name: r.name,
      updatedAt: r.updated_at,
    })),
  }
}

// PATCH /api/gallery/halls/:hallNo
// Body: { name: string } (1~24자)
// Auth: 운영 권한 확인 필요
// Response: { ok: true, hall: GalleryHall }
export async function updateGalleryHallName(
  db: { query: (sql: string, params: unknown[]) => Promise<{ rows: Array<{ hall_no: number; name: string; updated_at: string }> }> },
  hallNo: number,
  rawName: string
) {
  if (!Number.isInteger(hallNo) || hallNo < 1 || hallNo > 5) {
    return { ok: false, error: "전시관 번호는 1~5 사이여야 합니다." }
  }
  const name = rawName.trim().slice(0, 24)
  if (!name) {
    return { ok: false, error: "전시관 이름을 입력해 주세요." }
  }
  const { rows } = await db.query(
    `INSERT INTO gallery_halls (hall_no, name, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (hall_no) DO UPDATE SET name = EXCLUDED.name, updated_at = NOW()
     RETURNING hall_no, name, updated_at`,
    [hallNo, name]
  )
  const r = rows[0]
  return {
    ok: true,
    hall: {
      hallNo: r.hall_no as GalleryHall["hallNo"],
      name: r.name,
      updatedAt: r.updated_at,
    },
  }
}
