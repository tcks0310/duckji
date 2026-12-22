"use client"

import { useTopPanel } from "@/lib/top-panel"
import * as React from "react"
import { useState, useEffect, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { User, Edit3, LogOut, Settings, Heart, Ticket, ChevronDown } from "lucide-react"
import { UserProfile } from "@/components/auth/types"
import { useIsAdmin } from "@/lib/admin-access"
import { useMemberPoints } from "@/lib/member-points"
import { logoutMember } from "@/lib/member-auth"

export type AuthTab = "login" | "signup"

interface HeaderAuthProps {
  // undefined 면(홈이 아닌 화면) 저장된 로그인 정보를 직접 읽음
  currentUser?: UserProfile | null
  onOpenLogin?: (tab?: AuthTab) => void
  onLogout?: () => void
  likedCount?: number
}

// 상단 오른쪽 로그인·회원가입 버튼 (예전 오른쪽 위 떠 있던 로그인 배너를 대신함)
// 비로그인: 로그인 / 회원가입 버튼, 회원가입에 마우스를 올리면 신규 가입 혜택 안내
// 로그인: 이름·포인트 버튼, 누르면 내 메뉴 (마우스만 올려서는 안 열림) (마이페이지·예약·찜은 각 페이지로 이동)
export function HeaderAuth({
  currentUser,
  onLogout,
  likedCount = 0,
}: HeaderAuthProps) {
  const [storedUser, setStoredUser] = useState<UserProfile | null>(null)
  const [isPerksOpen, setIsPerksOpen] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  useTopPanel("profile", isMenuOpen, () => setIsMenuOpen(false))
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (currentUser !== undefined) return
    try {
      const saved = localStorage.getItem("dukji_user")
      if (saved) setStoredUser(JSON.parse(saved))
    } catch (e) {
      console.error(e)
    }
  }, [currentUser])

  const user = currentUser === undefined ? storedUser : currentUser
  // 덕지 포인트·관리자 버튼: 로그인한 회원만 서버 기준으로 표시
  const userPoints = useMemberPoints().balance ?? 0
  const isAdmin = useIsAdmin(user?.id)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false)
        setIsPerksOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMenuOpen(false)
        setIsPerksOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("touchstart", handleClickOutside, { passive: true })
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("touchstart", handleClickOutside)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [])

  // 로그인은 /login, 회원가입은 /join(내국인·외국인 선택) 페이지로 이동

  const handleLogout = async () => {
    setIsMenuOpen(false)
    if (onLogout) {
      onLogout()
      return
    }
    try {
      await logoutMember()
    } catch (e) {
      console.error(e)
    }
    try {
      localStorage.removeItem("dukji_user")
    } catch (e) {
      console.error(e)
    }
    setStoredUser(null)
    window.location.reload()
  }

  if (!user) {
    return (
      <div ref={rootRef} className="flex items-center gap-1 shrink-0">
        <a
          href="/login"
          onClick={() => setIsPerksOpen(false)}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-full text-xs font-bold text-zinc-700 hover:text-black hover:bg-black/5 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-zinc-800/60 transition-colors whitespace-nowrap"
        >
          <User className="w-3.5 h-3.5 sm:hidden" />
          <span>로그인</span>
        </a>

        <div
          className="relative hidden sm:block"
          onMouseEnter={() => setIsPerksOpen(true)}
          onMouseLeave={() => setIsPerksOpen(false)}
        >
          <a
            href="/join/"
            onClick={() => setIsPerksOpen(false)}
            onFocus={() => setIsPerksOpen(true)}
            onBlur={() => setIsPerksOpen(false)}
            aria-describedby="signup-perks"
            className="inline-flex items-center gap-1 h-8 px-3 rounded-full text-xs font-black text-white bg-red-600 hover:bg-red-500 transition-colors whitespace-nowrap"
          >
            <span>회원가입</span>
          </a>

          {/* 신규 가입 혜택 (hover·키보드 포커스 시) */}
          <AnimatePresence>
            {isPerksOpen && (
              <motion.div
                id="signup-perks"
                role="tooltip"
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
                className="absolute top-full right-0 pt-2 z-50 w-[260px]"
              >
                <div className="rounded-xl p-3.5 space-y-1 bg-white text-zinc-900 border border-black/10 shadow-xl shadow-black/10 dark:bg-black dark:text-zinc-100 dark:border-white/10 dark:shadow-black/70">
                  <p className="text-xs font-black">신규 가입 이벤트</p>
                  <p className="text-xs font-bold text-amber-600 dark:text-amber-300">가입 즉시 350 DP 증정</p>
                  <p className="text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">카카오·네이버로 3초 만에 시작하고 팝업 사전예약 &amp; MBTI 무료 분석을 즐겨보세요.</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    )
  }

  const menuItem =
    "w-full flex items-center gap-2.5 px-5 py-2 text-sm font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-black/[0.03] dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/[0.04] transition-colors"
  const menuIcon = "w-4 h-4 text-zinc-400 dark:text-zinc-500"

  return (
    <div ref={rootRef} className="shrink-0">
      <button
        onClick={() => setIsMenuOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isMenuOpen}
        aria-label="내 정보"
        className={`flex items-center gap-1.5 h-8 p-0.5 xl:pl-1 xl:pr-2 rounded-full text-xs font-bold transition-colors ${
          isMenuOpen
            ? "bg-black/[0.06] text-zinc-950 dark:bg-white/10 dark:text-white"
            : "text-zinc-700 hover:text-zinc-950 hover:bg-black/5 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10"
        }`}
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt={user.name} className="w-6 h-6 rounded-full object-cover" />
        ) : (
          <div className="w-6 h-6 rounded-full bg-amber-400 text-zinc-950 flex items-center justify-center text-[10px] font-black">
            {user.name?.[0]}
          </div>
        )}
        {/* 좁은 화면(사이드탭을 쓰는 폭)에서는 프로필 사진만 */}
        <span className="hidden xl:inline max-w-[80px] truncate">{user.name}</span>
        <ChevronDown className={`hidden xl:block w-3.5 h-3.5 text-zinc-400 transition-transform duration-200 ${isMenuOpen ? "rotate-180" : ""}`} />
      </button>

      {/* 내 정보 창: 상단 메뉴 바로 아래 오른쪽에 붙어, 전체 메뉴와 같은 바탕·속도로 미끄러져 내려옴 */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            role="menu"
            initial={{ clipPath: "inset(0 0 100% 0)", y: -8 }}
            animate={{ clipPath: "inset(0 0 0% 0)", y: 0 }}
            exit={{ clipPath: "inset(0 0 100% 0)", y: -8 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-2 sm:right-4 top-full z-30 w-72 pb-2 overflow-hidden rounded-b-2xl bg-white text-zinc-900 border-x border-b border-black/10 shadow-xl shadow-black/10 dark:bg-black dark:text-zinc-100 dark:border-white/10 dark:shadow-black/70"
          >
            <div className="flex items-center gap-3 px-5 pt-4 pb-3">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-amber-400 text-zinc-950 flex items-center justify-center text-sm font-black">{user.name?.[0]}</div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black truncate">{user.name}</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{user.email}</div>
              </div>
              <a href="/mypage/?tab=points" className="shrink-0 text-right">
                <div className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500">보유 DP</div>
                <div className="text-sm font-black text-amber-600 dark:text-amber-300 tabular-nums">{userPoints.toLocaleString()}</div>
              </a>
            </div>
            <div className="mx-5 border-t border-black/10 dark:border-white/10" />
            <div className="py-1.5">
              <a role="menuitem" href="/mypage/" className={menuItem}>
                <Edit3 className={menuIcon} />
                <span>마이페이지</span>
              </a>
              <a role="menuitem" href="/mypage/?tab=tickets" className={menuItem}>
                <Ticket className={menuIcon} />
                <span>예약·웨이팅</span>
              </a>
              <a role="menuitem" href="/mypage/liked/" className={menuItem}>
                <Heart className={menuIcon} />
                <span>찜한 항목</span>
                {likedCount > 0 && <span className="ml-auto text-xs text-zinc-400 tabular-nums">{likedCount}</span>}
              </a>
            </div>
            <div className="mx-5 border-t border-black/10 dark:border-white/10" />
            <div className="pt-1.5">
              {isAdmin && (
                <a role="menuitem" href="/admin" className={`app-hide ${menuItem}`}>
                  <Settings className={menuIcon} />
                  <span>관리자 센터</span>
                </a>
              )}
              <button role="menuitem" onClick={handleLogout} className={`${menuItem} text-left`}>
                <LogOut className={menuIcon} />
                <span>로그아웃</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
