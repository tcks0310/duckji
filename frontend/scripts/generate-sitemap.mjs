import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(__dirname, "..")
const menuFile = path.join(frontendDir, "lib", "site-menu.ts")
const outFile = path.join(frontendDir, "public", "sitemap.xml")

const SITE_ORIGIN = "https://www.duckji.com"
const API_SITEMAP = "https://api.duckji.com/api/galleries/sitemap.xml"

const normalizePath = (raw) => {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null
  if (raw.startsWith("/admin") || raw.startsWith("/api") || raw.startsWith("/login") || raw.startsWith("/signup")) return null
  const [pathname, qs] = raw.split("?")
  const withSlash = pathname.endsWith("/") ? pathname : `${pathname}/`
  return qs ? `${withSlash}?${qs}` : withSlash
}

// 1. 기본 고정 핵심 경로
const entries = new Map()
const addUrl = (loc, changefreq = "weekly", priority = "0.7", lastmod = "") => {
  if (!loc.startsWith("https://www.duckji.com/")) return
  if (!entries.has(loc)) {
    entries.set(loc, { loc, changefreq, priority, lastmod })
  }
}

addUrl(`${SITE_ORIGIN}/`, "daily", "1.0")

// 2. frontend/lib/site-menu.ts 에 등록된 모든 메뉴 경로 자동 수집 (새 메뉴 추가 시 자동 반영)
try {
  const menuSrc = fs.readFileSync(menuFile, "utf8")
  const hrefRe = /href:\s*["']([^"']+)["']/g
  let m
  while ((m = hrefRe.exec(menuSrc)) !== null) {
    const p = normalizePath(m[1])
    if (!p) continue
    const prio =
      p === "/popups/" || p === "/funding/" || p === "/play/saju-deep/" || p === "/play/mbti/" || p === "/play/ducknyang/"
        ? "0.9"
        : p === "/popups/pilgrimage/" || p === "/community/gallery/" || p === "/games/saju-dice/" || p === "/games/ecard/"
          ? "0.8"
          : "0.7"
    const freq = p.includes("/popups/") || p.includes("/funding/") || p.includes("/community/") ? "daily" : "weekly"
    addUrl(`${SITE_ORIGIN}${p}`, freq, prio)
  }
} catch (err) {
  console.warn("[generate-sitemap] site-menu.ts parse skipped:", err instanceof Error ? err.message : err)
}

// 추가 고정 페이지 (약관/소개 등)
for (const p of ["/about/", "/privacy/", "/terms/", "/refund/", "/consumer/", "/location-terms/"]) {
  addUrl(`${SITE_ORIGIN}${p}`, "monthly", "0.4")
}

// 3. 운영 API 동적 사이트맵(갤러리 게시판·개별 게시글·덕지순례 코스) 병합
try {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), 8000)
  const res = await fetch(API_SITEMAP, { signal: ac.signal })
  clearTimeout(timer)
  if (res.ok) {
    const xml = await res.text()
    const urlBlockRe = /<url>([\s\S]*?)<\/url>/g
    let ub
    while ((ub = urlBlockRe.exec(xml)) !== null) {
      const block = ub[1]
      const locM = block.match(/<loc>([^<]+)<\/loc>/)
      if (!locM) continue
      const loc = locM[1].trim()
      const lastmodM = block.match(/<lastmod>([^<]+)<\/lastmod>/)
      const freqM = block.match(/<changefreq>([^<]+)<\/changefreq>/)
      const prioM = block.match(/<priority>([^<]+)<\/priority>/)
      addUrl(loc, freqM ? freqM[1] : "weekly", prioM ? prioM[1] : "0.6", lastmodM ? lastmodM[1] : "")
    }
  }
} catch (err) {
  console.warn("[generate-sitemap] dynamic API sitemap fetch skipped:", err instanceof Error ? err.message : err)
}

const xmlLines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  "<!-- 자동 생성 파일 (frontend/scripts/generate-sitemap.mjs): site-menu.ts 모든 메뉴 + 갤러리 게시판/게시글 + 덕지순례 코스 -->",
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
]

for (const u of entries.values()) {
  const escLoc = u.loc.replace(/&/g, "&amp;")
  xmlLines.push(
    `  <url><loc>${escLoc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
  )
}
xmlLines.push("</urlset>", "")

fs.writeFileSync(outFile, xmlLines.join("\n"), "utf8")
console.log(`[generate-sitemap] wrote ${entries.size} URLs to public/sitemap.xml`)
