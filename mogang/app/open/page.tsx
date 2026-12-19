"use client"

import React, { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Building2,
  Calendar,
  Wallet,
  Plus,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  Lock,
  Upload,
} from "lucide-react"
import { MogangHeader, MogangFooter, FOCUS_RING } from "@/components/mogang-ui"
import {
  CLASS_CATEGORIES,
  KOREAN_BANKS,
  MIN_CLASS_PRICE,
  MAX_CLASS_PRICE,
  TIME_OPTIONS,
  calculateSettlement,
  classesService,
  uploadClassThumbnail,
  validateCapacityInput,
  validatePhoneInput,
  validatePriceInput,
  validateTimeRange,
  DEFAULT_CLASS_IMAGE,
} from "@/lib/classes-service"
import { getSessionMember, goToLogin, type MogangMember } from "@/lib/auth"
import type { BusinessType, ClassCategory, GangdongSpace } from "@/types/classes"

function OpenCourseFormContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const preselectedSpace = searchParams.get("spaceId") || "river-651"

  const [member, setMember] = useState<MogangMember | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [spaces, setSpaces] = useState<GangdongSpace[]>([])
  const [maxPriceLimit, setMaxPriceLimit] = useState<number>(MAX_CLASS_PRICE)

  const [title, setTitle] = useState("")
  const [subtitle, setSubtitle] = useState("")
  const [category, setCategory] = useState<ClassCategory>("craft")
  const [spaceId, setSpaceId] = useState(preselectedSpace)
  const [classDate, setClassDate] = useState("")
  const [startTime, setStartTime] = useState("14:00")
  const [endTime, setEndTime] = useState("16:00")
  const [price, setPrice] = useState<number>(35000)
  const [minStudents, setMinStudents] = useState<number>(3)
  const [maxStudents, setMaxStudents] = useState<number>(10)
  const [recruitmentDeadline, setRecruitmentDeadline] = useState("")

  const [instructorName, setInstructorName] = useState("")
  const [instructorBio, setInstructorBio] = useState("")
  const [instructorPhone, setInstructorPhone] = useState("")
  const [businessType, setBusinessType] = useState<BusinessType>("individual")
  const [businessNumber, setBusinessNumber] = useState("")

  const [description, setDescription] = useState("")
  const [materialsIncluded, setMaterialsIncluded] = useState("")
  const [thumbnailUrl, setThumbnailUrl] = useState<string>(DEFAULT_CLASS_IMAGE)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [curriculum, setCurriculum] = useState<string[]>([
    "1교시: 재료 및 기초 이론 소개",
    "2교시: 실습 및 1:1 피드백",
    "3교시: 완성 및 마무리",
  ])

  const [bankName, setBankName] = useState<string>(KOREAN_BANKS[0])
  const [accountNumber, setAccountNumber] = useState("")
  const [accountHolder, setAccountHolder] = useState("")

  const [agreedPolicy, setAgreedPolicy] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    getSessionMember()
      .then((m) => {
        setMember(m)
        if (m?.name) setInstructorName((prev) => prev || m.name)
      })
      .finally(() => setAuthChecked(true))

    Promise.all([classesService.getSpaces(), classesService.getConfig()])
      .then(([sp, cfg]) => {
        setSpaces(sp)
        if (sp.length > 0 && !sp.some((s) => s.id === preselectedSpace)) {
          setSpaceId(sp[0].id)
        }
        if (cfg.businessConfig?.maxPrice) {
          setMaxPriceLimit(cfg.businessConfig.maxPrice)
        }
      })
      .catch(() => {})
  }, [preselectedSpace])

  const selectedSpace = spaces.find((s) => s.id === spaceId) || spaces[0]
  const maxSpaceCap = selectedSpace ? selectedSpace.capacity : 16

  const priceErr = validatePriceInput(price, maxPriceLimit)
  const capErr = validateCapacityInput(maxStudents, maxSpaceCap)
  const minCapErr =
    !Number.isSafeInteger(minStudents) || minStudents < 1 || minStudents > maxStudents
      ? `최소 개설 인원은 1명 이상 정원(${maxStudents}명) 이하로 설정해 주세요.`
      : null
  const timeValidation = validateTimeRange(startTime, endTime)
  const durationMinutes = timeValidation.ok ? timeValidation.durationMinutes : 0

  const canCalculate = !priceErr && !capErr
  const expectedGross = canCalculate ? price * maxStudents : 0
  const settlement = calculateSettlement(expectedGross)

  const handleAddStep = () => {
    if (curriculum.length >= 8) return
    setCurriculum([...curriculum, `${curriculum.length + 1}교시: 내용을 입력해 주세요`])
  }

  const handleUpdateStep = (idx: number, val: string) => {
    const next = [...curriculum]
    next[idx] = val
    setCurriculum(next)
  }

  const handleRemoveStep = (idx: number) => {
    if (curriculum.length <= 1) return
    setCurriculum(curriculum.filter((_, i) => i !== idx))
  }

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingImage(true)
    setErrorMsg(null)
    try {
      const uploadedUrl = await uploadClassThumbnail(file)
      setThumbnailUrl(uploadedUrl)
    } catch (err: any) {
      setErrorMsg(err?.message || "이미지 업로드에 실패했습니다.")
    } finally {
      setUploadingImage(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (!member) {
      setErrorMsg("강의 개설 신청은 로그인 후 이용할 수 있습니다.")
      return
    }
    if (!title.trim() || !subtitle.trim()) {
      setErrorMsg("강의 제목과 한 줄 요약을 모두 입력해 주세요.")
      return
    }
    if (!classDate) {
      setErrorMsg("희망 강의 날짜를 선택해 주세요.")
      return
    }
    if (!timeValidation.ok) {
      setErrorMsg(timeValidation.error)
      return
    }
    if (priceErr) {
      setErrorMsg(priceErr)
      return
    }
    if (capErr) {
      setErrorMsg(capErr)
      return
    }
    if (minCapErr) {
      setErrorMsg(minCapErr)
      return
    }
    if (!instructorName.trim()) {
      setErrorMsg("강사명을 입력해 주세요.")
      return
    }
    const phoneErr = validatePhoneInput(instructorPhone)
    if (phoneErr) {
      setErrorMsg(phoneErr)
      return
    }
    if (!accountNumber.trim() || !accountHolder.trim()) {
      setErrorMsg("수수료 12% 제외 정산금을 입금받을 계좌번호와 예금주를 정확히 입력해 주세요.")
      return
    }
    if (!agreedPolicy) {
      setErrorMsg("공간 이용 수칙 및 수수료 12% 정산 정책에 동의해 주세요.")
      return
    }

    setSubmitting(true)
    try {
      await classesService.createCourse({
        title: title.trim(),
        subtitle: subtitle.trim(),
        category,
        spaceId: selectedSpace?.id || "river-651",
        classDate,
        startTime,
        endTime,
        price,
        minStudents,
        maxStudents,
        recruitmentDeadline: recruitmentDeadline ? new Date(recruitmentDeadline).toISOString() : undefined,
        instructorName: instructorName.trim(),
        instructorBio: instructorBio.trim(),
        instructorPhone: instructorPhone.trim(),
        businessType,
        businessNumber: businessType === "business" ? businessNumber.trim() : undefined,
        curriculum: curriculum.map((c) => c.trim()).filter(Boolean),
        description: description.trim() || subtitle.trim(),
        materialsIncluded: materialsIncluded.trim() || "기본 강의 공간·테이블·의자 포함",
        thumbnailUrl,
        bankName,
        accountNumber: accountNumber.replace(/[^0-9]/g, ""),
        accountHolder: accountHolder.trim(),
      })

      router.push("/my/?opened=1")
    } catch (err: any) {
      setErrorMsg(err?.message || "강의 개설 신청 중 오류가 발생했습니다.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1f2937] overflow-x-hidden">
      <MogangHeader activeTab="open" />

      <main className="max-w-[1080px] mx-auto px-4 sm:px-6 pt-8 space-y-8">
        <div>
          <span className="text-sm font-bold text-teal-700">OPEN A CLASS</span>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mt-1">
            강의 열기 신청
          </h1>
          <p className="text-base text-gray-600 mt-1">
            장소와 일정을 선택하고, 1인 수강료(최소 5,000원부터)와 정산 계좌를 등록해 주세요. 관리자 승인 후 모집이 시작됩니다.
          </p>
        </div>

        {authChecked && !member ? (
          <div className="p-8 rounded-2xl bg-white border border-gray-200 shadow-sm text-center space-y-4">
            <Lock className="w-10 h-10 text-teal-700 mx-auto" aria-hidden />
            <h2 className="text-xl font-bold text-gray-900">로그인이 필요한 서비스입니다</h2>
            <p className="text-base text-gray-600 max-w-md mx-auto">
              강의 개설 신청 및 정산 계좌 관리는 로그인한 회원만 이용할 수 있습니다. 덕지 계정으로도 바로 로그인할 수 있습니다.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => goToLogin("/open/")}
                className={`px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base transition-colors ${FOCUS_RING}`}
              >
                로그인하기
              </button>
              <Link
                href="/browse/"
                className={`px-5 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-base transition-colors ${FOCUS_RING}`}
              >
                클래스 둘러보기
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8" noValidate>
            {errorMsg && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold flex items-center gap-2.5"
              >
                <AlertCircle className="w-5 h-5 text-red-700 shrink-0" aria-hidden />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* 1. 대여 공간 선택 */}
            <section className="min-w-0 p-6 sm:p-8 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-5">
              <div className="flex items-center gap-2 text-lg font-bold text-gray-900">
                <Building2 className="w-5 h-5 text-teal-700" aria-hidden />
                <h2>1. 강의 장소 선택</h2>
              </div>

              <div
                role="radiogroup"
                aria-label="강의 장소 선택"
                className="grid grid-cols-1 gap-3"
              >
                {spaces.map((s) => {
                  const active = s.id === (selectedSpace?.id || spaceId)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setSpaceId(s.id)
                        if (maxStudents > s.capacity) setMaxStudents(s.capacity)
                      }}
                      className={`min-w-0 w-full text-left p-4 sm:p-5 rounded-xl border transition-all ${FOCUS_RING} ${
                        active
                          ? "bg-teal-50/70 border-teal-700 ring-1 ring-teal-700"
                          : "bg-gray-50 border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold px-2.5 py-0.5 rounded-full bg-teal-700 text-white">
                          {s.badge}
                        </span>
                        <span className="text-sm text-gray-700 font-semibold">
                          최대 {s.capacity}명 수용
                        </span>
                      </div>
                      <div className="font-bold text-gray-900 text-base sm:text-lg mt-2 break-words">
                        {s.name}
                      </div>
                      <div className="text-sm text-gray-600 mt-1 break-words">
                        {s.address}
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* 2. 기본 정보 및 일정 */}
            <section className="min-w-0 p-6 sm:p-8 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-5">
              <div className="flex items-center gap-2 text-lg font-bold text-gray-900">
                <Calendar className="w-5 h-5 text-teal-700" aria-hidden />
                <h2>2. 강의 기본 정보 및 진행 일정</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5 min-w-0">
                  <label htmlFor="course-title" className="text-sm font-bold text-gray-800 block">
                    강의 제목 <span className="text-teal-700">*</span>
                  </label>
                  <input
                    id="course-title"
                    type="text"
                    required
                    aria-required="true"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="예: 나만의 시그니처 향수 원데이 클래스 (50ml)"
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5 min-w-0">
                  <label htmlFor="course-subtitle" className="text-sm font-bold text-gray-800 block">
                    한 줄 요약 소개 <span className="text-teal-700">*</span>
                  </label>
                  <input
                    id="course-subtitle"
                    type="text"
                    required
                    aria-required="true"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="예: 입문자도 쉽게 만드는 나만의 니치 퍼퓸 조향 실습"
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                  />
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="course-category" className="text-sm font-bold text-gray-800 block">
                    분야 <span className="text-teal-700">*</span>
                  </label>
                  <select
                    id="course-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ClassCategory)}
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 font-semibold ${FOCUS_RING}`}
                  >
                    {CLASS_CATEGORIES.filter((c) => c.id !== "all").map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="course-date" className="text-sm font-bold text-gray-800 block">
                    희망 강의 날짜 <span className="text-teal-700">*</span>
                  </label>
                  <input
                    id="course-date"
                    type="date"
                    required
                    aria-required="true"
                    value={classDate}
                    onChange={(e) => setClassDate(e.target.value)}
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 ${FOCUS_RING}`}
                  />
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="course-start-time" className="text-sm font-bold text-gray-800 block">
                    시작 시간 <span className="text-teal-700">*</span>
                  </label>
                  <select
                    id="course-start-time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 font-semibold ${FOCUS_RING}`}
                  >
                    {TIME_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="course-end-time" className="text-sm font-bold text-gray-800 block">
                    종료 시간 <span className="text-teal-700">*</span>{" "}
                    <span className="text-gray-600 font-normal">
                      {durationMinutes > 0 ? `(${durationMinutes}분 진행)` : ""}
                    </span>
                  </label>
                  <select
                    id="course-end-time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 font-semibold ${FOCUS_RING}`}
                  >
                    {TIME_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 text-sm text-gray-600">
                  ※ 같은 장소·날짜에는 앞뒤 정리 시간 30분을 포함해 시간이 겹치는 강의를 중복 개설할 수 없습니다.
                </div>

                {/* 대표 이미지 업로드 */}
                <div className="sm:col-span-2 space-y-2 min-w-0 pt-2">
                  <label htmlFor="course-thumb-upload" className="text-sm font-bold text-gray-800 block">
                    대표 사진 업로드 (선택 · 미업로드 시 기본 썸네일 제공)
                  </label>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="w-36 h-24 rounded-xl overflow-hidden border border-gray-200 bg-gray-100 shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={thumbnailUrl || DEFAULT_CLASS_IMAGE}
                        alt="강의 대표 이미지 미리보기"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-2">
                      <label
                        htmlFor="course-thumb-upload"
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 border border-gray-300 text-sm font-bold text-gray-800 cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        <Upload className="w-4 h-4 text-teal-700" aria-hidden />
                        <span>{uploadingImage ? "업로드 중..." : "사진 파일 선택"}</span>
                      </label>
                      <input
                        id="course-thumb-upload"
                        type="file"
                        accept="image/*"
                        onChange={handleImageFileChange}
                        className="sr-only"
                      />
                      <p className="text-sm text-gray-600">
                        JPG, PNG, WEBP 이미지 (최대 8MB)
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-2">
                <label htmlFor="course-desc" className="text-sm font-bold text-gray-800 block">
                  상세 소개
                </label>
                <textarea
                  id="course-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="수강 대상, 수업 특징, 완성작 안내 등을 자유롭게 작성해 주세요."
                  className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="course-materials" className="text-sm font-bold text-gray-800 block">
                  제공 사항 및 준비물 안내
                </label>
                <input
                  id="course-materials"
                  type="text"
                  value={materialsIncluded}
                  onChange={(e) => setMaterialsIncluded(e.target.value)}
                  placeholder="예: 실습 재료 일체 및 포장 패키지 포함 (개인 준비물 없음)"
                  className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                />
              </div>

              {/* 커리큘럼 */}
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-gray-800">커리큘럼 구성</span>
                  <button
                    type="button"
                    onClick={handleAddStep}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-sm font-bold hover:bg-teal-100 ${FOCUS_RING}`}
                  >
                    <Plus className="w-4 h-4" aria-hidden /> 단계 추가
                  </button>
                </div>
                <div className="space-y-2">
                  {curriculum.map((step, idx) => (
                    <div key={idx} className="flex items-center gap-2 min-w-0">
                      <label htmlFor={`curriculum-step-${idx}`} className="sr-only">
                        커리큘럼 {idx + 1}단계
                      </label>
                      <input
                        id={`curriculum-step-${idx}`}
                        type="text"
                        value={step}
                        onChange={(e) => handleUpdateStep(idx, e.target.value)}
                        className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 ${FOCUS_RING}`}
                      />
                      {curriculum.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveStep(idx)}
                          aria-label={`커리큘럼 ${idx + 1}단계 삭제`}
                          className={`w-11 h-11 flex items-center justify-center rounded-xl text-gray-500 hover:text-red-700 hover:bg-red-50 shrink-0 ${FOCUS_RING}`}
                        >
                          <Trash2 className="w-4 h-4" aria-hidden />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 3. 수강료 책정 및 최소·최대 인원 */}
            <section className="min-w-0 p-6 sm:p-8 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-5">
              <div className="flex items-center gap-2 text-lg font-bold text-gray-900">
                <Wallet className="w-5 h-5 text-teal-700" aria-hidden />
                <h2>3. 수강료 및 모집 인원 설정</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="course-price" className="text-sm font-bold text-gray-800 block">
                    1인 수강료 (최소 5,000원, 100원 단위) <span className="text-teal-700">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="course-price"
                      type="number"
                      min={MIN_CLASS_PRICE}
                      max={maxPriceLimit}
                      step={100}
                      required
                      aria-required="true"
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base font-bold text-gray-900 ${FOCUS_RING}`}
                    />
                    <span className="text-sm text-gray-700 font-bold shrink-0">원</span>
                  </div>
                  {priceErr && <p className="text-sm text-red-700 font-semibold">{priceErr}</p>}
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="course-min-students" className="text-sm font-bold text-gray-800 block">
                    최소 개설 인원 <span className="text-teal-700">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="course-min-students"
                      type="number"
                      min={1}
                      max={maxStudents}
                      required
                      aria-required="true"
                      value={minStudents}
                      onChange={(e) => setMinStudents(Number(e.target.value))}
                      className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base font-bold text-gray-900 ${FOCUS_RING}`}
                    />
                    <span className="text-sm text-gray-700 font-bold shrink-0">명</span>
                  </div>
                  {minCapErr && <p className="text-sm text-red-700 font-semibold">{minCapErr}</p>}
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="course-max-students" className="text-sm font-bold text-gray-800 block">
                    모집 정원 (최대 {maxSpaceCap}명) <span className="text-teal-700">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="course-max-students"
                      type="number"
                      min={1}
                      max={maxSpaceCap}
                      required
                      aria-required="true"
                      value={maxStudents}
                      onChange={(e) => setMaxStudents(Number(e.target.value))}
                      className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base font-bold text-gray-900 ${FOCUS_RING}`}
                    />
                    <span className="text-sm text-gray-700 font-bold shrink-0">명</span>
                  </div>
                  {capErr && <p className="text-sm text-red-700 font-semibold">{capErr}</p>}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="course-deadline" className="text-sm font-bold text-gray-800 block">
                  모집 마감 일시 (미입력 시 수업 시작 24시간 전 자동 마감)
                </label>
                <input
                  id="course-deadline"
                  type="datetime-local"
                  value={recruitmentDeadline}
                  onChange={(e) => setRecruitmentDeadline(e.target.value)}
                  className={`w-full sm:w-80 min-w-0 px-4 py-2.5 rounded-xl bg-white border border-gray-300 text-base text-gray-900 ${FOCUS_RING}`}
                />
                <p className="text-sm text-gray-600">
                  ※ 모집 마감 시점에 신청 인원이 최소 개설 인원({minStudents}명) 미만이면 자동 폐강되며 결제 건은 전액 환불됩니다.
                </p>
              </div>

              {canCalculate && (
                <div className="p-5 rounded-xl bg-teal-50/70 border border-teal-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <div className="text-sm text-gray-600">정원 마감 시 총 수강료</div>
                    <div className="text-lg font-bold text-gray-900 mt-0.5 whitespace-nowrap">
                      {settlement.grossAmount.toLocaleString()}원
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600">플랫폼·공간 수수료 (12%)</div>
                    <div className="text-lg font-bold text-gray-700 mt-0.5 whitespace-nowrap">
                      -{settlement.feeAmount.toLocaleString()}원
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-teal-800 font-bold">강사 정산 예정액 (88%)</div>
                    <div className="text-xl font-black text-teal-900 mt-0.5 whitespace-nowrap">
                      {settlement.netAmount.toLocaleString()}원
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* 4. 강사 정보 및 정산 계좌 */}
            <section className="min-w-0 p-6 sm:p-8 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-5">
              <div className="flex items-center gap-2 text-lg font-bold text-gray-900">
                <ShieldCheck className="w-5 h-5 text-teal-700" aria-hidden />
                <h2>4. 강사 정보 및 정산 입금 계좌</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="instructor-name" className="text-sm font-bold text-gray-800 block">
                    강사명 / 활동명 <span className="text-teal-700">*</span>
                  </label>
                  <input
                    id="instructor-name"
                    type="text"
                    required
                    aria-required="true"
                    autoComplete="name"
                    value={instructorName}
                    onChange={(e) => setInstructorName(e.target.value)}
                    placeholder="수강생에게 표시될 강사명"
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                  />
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="instructor-phone" className="text-sm font-bold text-gray-800 block">
                    강사 연락처 (휴대폰) <span className="text-teal-700">*</span>
                  </label>
                  <input
                    id="instructor-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    required
                    aria-required="true"
                    value={instructorPhone}
                    onChange={(e) => setInstructorPhone(e.target.value)}
                    placeholder="010-0000-0000"
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5 min-w-0">
                  <label htmlFor="instructor-bio" className="text-sm font-bold text-gray-800 block">
                    강사 한 줄 이력 (선택 · 비워두면 표시하지 않음)
                  </label>
                  <input
                    id="instructor-bio"
                    type="text"
                    value={instructorBio}
                    onChange={(e) => setInstructorBio(e.target.value)}
                    placeholder="예: 조향 스튜디오 운영 · 원데이 클래스 진행"
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                  />
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="business-type" className="text-sm font-bold text-gray-800 block">
                    개인 / 사업자 구분
                  </label>
                  <select
                    id="business-type"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 font-semibold ${FOCUS_RING}`}
                  >
                    <option value="individual">개인 강사</option>
                    <option value="business">개인/법인 사업자</option>
                  </select>
                </div>

                {businessType === "business" && (
                  <div className="space-y-1.5 min-w-0">
                    <label htmlFor="business-number" className="text-sm font-bold text-gray-800 block">
                      사업자등록번호
                    </label>
                    <input
                      id="business-number"
                      type="text"
                      value={businessNumber}
                      onChange={(e) => setBusinessNumber(e.target.value)}
                      placeholder="000-00-00000"
                      className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                    />
                  </div>
                )}

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="bank-name" className="text-sm font-bold text-gray-800 block">
                    정산 입금 은행 <span className="text-teal-700">*</span>
                  </label>
                  <select
                    id="bank-name"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 font-semibold ${FOCUS_RING}`}
                  >
                    {KOREAN_BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="account-holder" className="text-sm font-bold text-gray-800 block">
                    예금주명 <span className="text-teal-700">*</span>
                  </label>
                  <input
                    id="account-holder"
                    type="text"
                    required
                    aria-required="true"
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    placeholder="실명 또는 법인명"
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 placeholder:text-gray-500 ${FOCUS_RING}`}
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5 min-w-0">
                  <label htmlFor="account-number" className="text-sm font-bold text-gray-800 block">
                    정산 계좌번호 (- 없이 숫자만 입력 · 암호화 저장 후 뒤 4자리만 표시) <span className="text-teal-700">*</span>
                  </label>
                  <input
                    id="account-number"
                    type="text"
                    inputMode="numeric"
                    required
                    aria-required="true"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="예: 123456789012"
                    className={`w-full min-w-0 px-4 py-3 rounded-xl bg-white border border-gray-300 text-base text-gray-900 font-mono placeholder:text-gray-500 ${FOCUS_RING}`}
                  />
                </div>
              </div>

              <label className="flex items-start gap-3 min-h-[44px] p-4 rounded-xl bg-gray-50 border border-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreedPolicy}
                  onChange={(e) => setAgreedPolicy(e.target.checked)}
                  className={`mt-1 w-5 h-5 accent-teal-700 shrink-0 ${FOCUS_RING}`}
                />
                <span className="text-sm text-gray-700 leading-relaxed">
                  <strong>[필수] 공간 이용 및 수수료 12% 정산 동의:</strong> 모강에서 수강료를 PG사 안전결제로 수납한 뒤, 플랫폼·공간 수수료 <strong>12%(부가세 포함)를 뺀 금액(88%)</strong>을 수업 종료 3일 후 확정하여 첫 수요일에 등록 계좌로 정산 입금받는 것에 동의합니다.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold text-base flex items-center justify-center gap-2 transition-all ${FOCUS_RING}`}
              >
                <CheckCircle2 className="w-5 h-5" aria-hidden />
                {submitting ? "강의 개설 신청 접수 중..." : "강의 열기 신청 완료하기"}
              </button>
            </section>
          </form>
        )}
      </main>

      <MogangFooter />
    </div>
  )
}

export default function OpenCoursePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-gray-600 text-base">
          강의 개설 화면을 준비 중입니다...
        </div>
      }
    >
      <OpenCourseFormContent />
    </Suspense>
  )
}
