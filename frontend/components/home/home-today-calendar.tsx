"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, ChevronLeft, ChevronRight, MapPin } from "lucide-react"
import type { PopupEvent } from "@/data/popup-data"
import { popupDetailHref } from "@/lib/popup-service"
import { HOME_DIVIDE, HOME_HOVER_TEXT, HOME_LINE, HOME_SURFACE, HOME_T1, HOME_T2, HOME_T3 } from "@/components/home/home-ui"
import { fetchPartyEvents, PARTY_EVENT_KIND_LABELS, partyFundingHref, type PartyEvent } from "@/lib/party-api"

// 홈 첫 화면: 날짜 하나를 골라(기본 오늘) 그날 열려 있는 팝업과 그날의 이벤트(파티 캘린더)를 봄
// 팝업 → 팝업 상세, 이벤트 → 이벤트 페이지(파티할래요? 글 · 이 날로 펀딩 열기) → 펀딩

const WEEK = ["일", "월", "화", "수", "목", "금", "토"]
const pad = (n: number) => String(n).padStart(2, "0")
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const shortDate = (s: string) => `${Number(s.slice(5, 7))}.${Number(s.slice(8, 10))}`

// 이벤트는 월·일(+연도, 없으면 매년). 평년의 2월 29일 이벤트는 2월 28일에 보여 줌
function eventOn(e: PartyEvent, d: Date) {
  if (e.year && e.year !== d.getFullYear()) return false
  const last = new Date(d.getFullYear(), e.month, 0).getDate()
  return e.month === d.getMonth() + 1 && Math.min(e.day, last) === d.getDate()
}

const popupOn = (p: PopupEvent, key: string) => Boolean(p.startDate && p.endDate) && p.startDate <= key && p.endDate >= key

const KIND_TONE: Record<PartyEvent["kind"], string> = {
  birthday: "text-pink-600 dark:text-pink-300 border-pink-500/40",
  anniversary: "text-amber-700 dark:text-amber-300 border-amber-500/40",
  story: "text-sky-700 dark:text-sky-300 border-sky-500/40",
  real: "text-emerald-700 dark:text-emerald-300 border-emerald-500/40",
}

// 홈은 미리 만들어 둔 정적 페이지라 '오늘'은 방문한 브라우저에서 정함 (만들 때 날짜로 그리면 하루 지나면 틀림)
export function HomeTodayCalendar({ popups, children }: { popups: PopupEvent[]; children?: React.ReactNode }) {
  const [today, setToday] = React.useState<Date | null>(null)
  React.useEffect(() => {
    const t = new Date()
    setToday(new Date(t.getFullYear(), t.getMonth(), t.getDate()))
  }, [])
  if (!today) return <div className="min-h-[400px]" />
  return <TodayCalendar popups={popups} today={today}>{children}</TodayCalendar>
}

function TodayCalendar({ popups, today, children }: { popups: PopupEvent[]; today: Date; children?: React.ReactNode }) {
  const [selected, setSelected] = React.useState(today)
  const [month, setMonth] = React.useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [events, setEvents] = React.useState<PartyEvent[] | null>(null)

  React.useEffect(() => {
    let alive = true
    fetchPartyEvents()
      .then((list) => alive && setEvents(list))
      .catch(() => alive && setEvents([]))
    return () => {
      alive = false
    }
  }, [])

  const selectedKey = keyOf(selected)
  const dayPopups = React.useMemo(
    () => popups.filter((p) => popupOn(p, selectedKey)).sort((a, b) => a.endDate.localeCompare(b.endDate)),
    [popups, selectedKey]
  )
  const dayEvents = React.useMemo(() => (events || []).filter((e) => eventOn(e, selected)), [events, selected])

  // 달력 칸: 그 달 1일이 있는 주의 일요일부터 그 달 마지막 날이 있는 주까지 (4~6주)
  const cells = React.useMemo(() => {
    const start = new Date(month.getFullYear(), month.getMonth(), 1 - month.getDay())
    const weeks = Math.ceil((month.getDay() + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7)
    return Array.from({ length: weeks * 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))
  }, [month])
  const marks = React.useMemo(() => {
    const m = new Map<string, { popup: boolean; event: boolean }>()
    for (const d of cells) {
      const key = keyOf(d)
      m.set(key, { popup: popups.some((p) => popupOn(p, key)), event: (events || []).some((e) => eventOn(e, d)) })
    }
    return m
  }, [cells, popups, events])

  const pick = (d: Date) => {
    setSelected(d)
    if (d.getMonth() !== month.getMonth() || d.getFullYear() !== month.getFullYear()) setMonth(new Date(d.getFullYear(), d.getMonth(), 1))
  }
  const moveMonth = (dir: -1 | 1) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + dir, 1))
  const isToday = selectedKey === keyOf(today)


  return (
    <div className="grid grid-cols-1 gap-6 xl:gap-10 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
      {/* 달력 */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <button type="button" aria-label="이전 달" onClick={() => moveMonth(-1)} className={`w-8 h-8 rounded-full flex items-center justify-center ${HOME_T3} hover:bg-black/5 dark:hover:bg-white/10`}>
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className={`text-sm font-black tabular-nums ${HOME_T1}`}>
            {month.getFullYear()}.{pad(month.getMonth() + 1)}
          </span>
          <button type="button" aria-label="다음 달" onClick={() => moveMonth(1)} className={`w-8 h-8 rounded-full flex items-center justify-center ${HOME_T3} hover:bg-black/5 dark:hover:bg-white/10`}>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className={`grid grid-cols-7 text-center text-[11px] font-bold mb-1 ${HOME_T3}`}>
          {WEEK.map((w, i) => (
            <span key={w} className={i === 0 ? "text-rose-500 dark:text-rose-400" : i === 6 ? "text-sky-600 dark:text-sky-400" : ""}>
              {w}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7" role="grid" aria-label="날짜 고르기">
          {cells.map((d) => {
            const key = keyOf(d)
            const inMonth = d.getMonth() === month.getMonth()
            const sel = key === selectedKey
            const mark = marks.get(key)
            return (
              <button
                key={key}
                type="button"
                onClick={() => pick(d)}
                aria-pressed={sel}
                aria-label={`${d.getMonth() + 1}월 ${d.getDate()}일`}
                className="h-9 flex flex-col items-center justify-center"
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs tabular-nums transition-colors ${
                    sel
                      ? "bg-amber-400 text-zinc-950 font-black"
                      : key === keyOf(today)
                      ? `ring-1 ring-amber-500/70 dark:ring-amber-300/70 font-bold ${HOME_T1}`
                      : inMonth
                      ? "text-zinc-800 dark:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10"
                      : "text-zinc-300 dark:text-zinc-600 hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                >
                  {d.getDate()}
                </span>
                <span className="h-1 flex gap-0.5 -mt-0.5" aria-hidden>
                  {mark?.popup && <span className="w-1 h-1 rounded-full bg-rose-500 dark:bg-rose-400" />}
                  {mark?.event && <span className="w-1 h-1 rounded-full bg-emerald-500 dark:bg-emerald-400" />}
                </span>
              </button>
            )
          })}
        </div>
        <p className={`mt-3 flex items-center gap-4 text-[11px] ${HOME_T3}`}>
          <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-rose-400" /> 팝업</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" /> 이벤트</span>
        </p>

        {/* 고른 날의 이벤트: 달력 바로 아래 한 줄씩 (hj 12-22) */}
        <div className={`mt-4 pt-3 border-t ${HOME_LINE}`}>
          <div className="flex items-center justify-between">
            <p className={`text-xs font-bold ${HOME_T3}`}>
              {selected.getMonth() + 1}.{selected.getDate()} 이벤트 <span className="tabular-nums">{dayEvents.length}</span>
            </p>
            <Link href="/funding/party/" className={`text-xs ${HOME_T3} hover:text-amber-600 dark:hover:text-amber-300 inline-flex items-center gap-0.5`}>
              이벤트 캘린더 <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {events === null ? (
            <p className={`py-2 text-xs ${HOME_T3}`}>불러오는 중이에요.</p>
          ) : dayEvents.length ? (
            <ul className="mt-1.5 space-y-1">
              {dayEvents.map((e) => (
                <li key={e.slug} className="flex items-center gap-2 text-xs">
                  <span className={`shrink-0 text-[10px] font-bold px-1.5 py-px rounded border ${KIND_TONE[e.kind]}`}>{PARTY_EVENT_KIND_LABELS[e.kind]}</span>
                  <a href={`/funding/party/event?slug=${encodeURIComponent(e.slug)}`} className={`min-w-0 flex-1 truncate font-semibold ${HOME_T1} hover:text-amber-600 dark:hover:text-amber-300`}>
                    {e.title}
                    <span className={`font-normal ${HOME_T3}`}> · {e.workTitle}{e.characterName ? ` ${e.characterName}` : ""}</span>
                  </a>
                  <a href={partyFundingHref(e)} className="shrink-0 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline">
                    펀딩 열기
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`py-2 text-xs ${HOME_T3}`}>이날 등록된 이벤트가 없어요.</p>
          )}
        </div>
      </div>

      {/* 고른 날의 팝업 목록, 그 아래 오늘 핫한 팝업 */}
      <div className={`min-w-0 lg:border-l ${HOME_LINE} lg:pl-6 xl:pl-10`}>
        <div className="flex items-center justify-between gap-3">
          <h3 className={`text-base font-black ${HOME_T1}`}>
            {selected.getMonth() + 1}.{selected.getDate()} <span className={`text-xs font-bold ${HOME_T3}`}>({WEEK[selected.getDay()]}) 팝업 {dayPopups.length}</span>
          </h3>
          <div className="flex items-center gap-3">
            {!isToday && (
              <button type="button" onClick={() => pick(today)} className={`shrink-0 px-3 py-1 rounded-full border ${HOME_LINE} text-xs font-bold ${HOME_T2} hover:bg-black/5 dark:hover:bg-white/10`}>
                오늘로
              </button>
            )}
            <Link href="/popups/calendar/" className={`text-xs ${HOME_T3} hover:text-amber-600 dark:hover:text-amber-300 inline-flex items-center gap-0.5`}>
              일정·지도 <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
        {dayPopups.length ? (
          <ul className={`mt-1 max-h-[140px] overflow-y-auto pr-1 ${HOME_DIVIDE}`}>
            {dayPopups.map((p) => (
              <li key={p.id}>
                <a href={popupDetailHref(p.id)} className="group flex items-center gap-3 py-2">
                  <span className={`w-8 h-10 shrink-0 rounded overflow-hidden ${HOME_SURFACE}`}>
                    {p.posterUrl && <img src={p.posterUrl} alt="" loading="lazy" className="w-full h-full object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm font-bold truncate ${HOME_T1} ${HOME_HOVER_TEXT}`}>{p.title}</span>
                    <span className={`mt-0.5 flex items-center gap-1 text-xs truncate ${HOME_T3}`}>
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{p.venueName || p.location}</span>
                    </span>
                  </span>
                  <span className={`shrink-0 text-right text-[11px] tabular-nums ${HOME_T3}`}>
                    {shortDate(p.startDate)} ~ {shortDate(p.endDate)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className={`py-4 text-xs ${HOME_T3}`}>이날 열려 있는 팝업이 없어요.</p>
        )}
        {children}
      </div>
    </div>
  )
}
