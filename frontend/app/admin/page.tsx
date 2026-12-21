"use client"

import { useEffect, useState } from "react"
import { apiFetch } from "@/lib/api"

// 관리자 센터는 admin.duckji.com(비공개 레포 hj-3/duckji_admin)으로 옮겨짐
// 이 주소(/admin/, 관리자 메뉴·알림 링크)는 서버에서 1분짜리 넘김표를 받아 관리자 사이트로 넘겨 주기만 함
// 관리자 로그인이 안 돼 있으면 로그인 화면으로 (로그인 뒤 다시 이리로)
export default function AdminHandoffPage() {
  const [message, setMessage] = useState("관리자 센터로 이동 중...")

  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab")
    const next = tab && /^[A-Za-z]+$/.test(tab) ? `/?tab=${tab}` : "/"
    apiFetch("/api/admin/site/handoff", { method: "POST" })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}))
        if (res.ok && typeof json.url === "string") {
          window.location.replace(next === "/" ? json.url : `${json.url}&next=${encodeURIComponent(next)}`)
        } else if (res.status === 401) {
          window.location.replace(`/login/?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)
        } else {
          setMessage(json.error || "관리자 센터로 이동하지 못했어요. 잠시 후 다시 시도해 주세요.")
        }
      })
      .catch(() => setMessage("연결에 실패했어요. 잠시 후 다시 시도해 주세요."))
  }, [])

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-zinc-400 text-sm font-semibold">{message}</div>
  )
}
