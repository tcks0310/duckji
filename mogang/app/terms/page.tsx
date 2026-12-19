"use client"

import React from "react"
import Link from "next/link"
import { MogangHeader, MogangFooter, FOCUS_RING } from "@/components/mogang-ui"

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1f2937] overflow-x-hidden">
      <MogangHeader activeTab="legal" />

      <main className="max-w-[1080px] mx-auto px-4 sm:px-6 pt-8 space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/terms/"
            aria-current="page"
            className={`px-4 py-2 rounded-xl text-sm font-bold bg-teal-700 text-white ${FOCUS_RING}`}
          >
            서비스 이용약관
          </Link>
          <Link
            href="/privacy/"
            className={`px-4 py-2 rounded-xl text-sm font-bold bg-white text-gray-700 border border-gray-300 hover:text-gray-900 ${FOCUS_RING}`}
          >
            개인정보처리방침
          </Link>
        </div>

        <article className="p-6 sm:p-10 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-6">
          <header className="pb-5 border-b border-gray-200 space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
              모강(모두의 강의) 서비스 이용약관
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
              <span>운영사: 주식회사 시야 (SIAA Co., Ltd.)</span>
              <span>도메인: https://mogang.siaa.kr</span>
              <span>버전 · 시행일: 초안 [검토 필요]</span>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-semibold">
              본 약관은 법무 검토 중인 초안이며, 아직 확정되지 않은 세부 수치·절차는 [검토 필요]로 표시되어 있습니다.
            </div>
          </header>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">제1조 (목적)</h2>
            <p>
              이 약관은 주식회사 시야(이하 &quot;회사&quot;)가 운영하는 모강(모두의 강의, 도메인 https://mogang.siaa.kr, 이하 &quot;서비스&quot;)을 이용할 때 회사와 회원(강사 및 수강생)의 권리·의무 및 책임사항을 정함을 목적으로 합니다.
            </p>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">제2조 (용어의 정의)</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>&quot;회원&quot;이란 이 약관에 동의하고 회사의 통합 회원 계정(덕지 계정 포함)으로 로그인하여 서비스를 이용하는 자를 말합니다.</li>
              <li>&quot;강사&quot;란 서비스 내 지정된 공간에서 원데이 클래스·세미나 등 강의를 개설하고 수강생에게 수업을 제공하는 회원을 말합니다.</li>
              <li>&quot;수강생&quot;이란 강사가 개설한 강의를 신청하고 수강료를 결제하여 수업에 참여하는 회원을 말합니다.</li>
              <li>&quot;수강료&quot;란 강사가 1인 최소 5,000원 이상(100원 단위)으로 직접 설정하여 수강생이 결제하는 금액을 말합니다.</li>
              <li>&quot;정산금&quot;이란 총 수강료 결제 금액에서 플랫폼 및 공간 이용 수수료(12%, 부가세 포함)를 차감한 뒤 강사에게 지급하는 금액(88%)을 말합니다.</li>
            </ul>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">제3조 (약관의 게시와 변경)</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>회사는 이 약관과 상호, 대표자, 주소, 사업자등록번호, 연락처를 서비스 첫 화면 하단에 게시합니다.</li>
              <li>회사는 관련 법령을 위반하지 않는 범위에서 약관을 변경할 수 있습니다. 변경 시 시행일 7일 전부터 공지하며, 회원에게 불리한 변경은 30일 전부터 공지합니다.</li>
            </ul>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">제4조 (회원가입 및 계정 연동)</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>회원은 회사가 운영하는 기존 회원 DB(주식회사 시야 통합 회원)를 통해 가입하거나 기존 계정으로 로그인할 수 있습니다.</li>
              <li>만 14세 미만은 회원가입을 할 수 없습니다.</li>
            </ul>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">제5조 (통신판매중개자로서의 지위 및 책임)</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>주식회사 시야는 통신판매중개자이며 수업의 당사자는 강사입니다.</strong>
              </li>
              <li>회사는 강의 공간 대여 및 예약·결제·정산 시스템을 제공하며, 각 강의의 커리큘럼, 수업 진행, 안전 관리 및 품질에 대한 일차적 책임은 강사에게 있습니다.</li>
            </ul>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">제6조 (강의 개설 및 공간 이용)</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>강사는 서비스에서 활성화된 대여 공간(서울특별시 강동구 고덕비즈밸리로 51, 아이파크더리버 651호 크리에이티브 스튜디오 등)과 일정을 선택하여 개설을 신청합니다.</li>
              <li>개설 신청된 강의는 관리자의 검토 및 승인(`open`) 후에만 공개 목록에 노출됩니다.</li>
              <li>같은 공간·날짜에는 수업 앞뒤 정리 시간(30분)을 포함하여 시간이 겹치는 강의를 중복 개설할 수 없습니다.</li>
              <li>회차당 최소 공간 이용료 부과 여부 및 외부 장소 개설 허용 범위는 회사의 정책 설정에 따릅니다. <strong>[검토 필요]</strong></li>
            </ul>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">제7조 (수강 신청, 결제 및 자동 폐강)</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>수강생은 전자결제대행사(PG사) 안전결제를 통해 수강료를 결제합니다.</li>
              <li>모집 마감(기본 수업 시작 24시간 전) 시점에 결제 완료 인원이 강사가 설정한 최소 개설 인원에 미달하는 경우, 해당 강의는 자동 폐강되며 결제된 수강료는 전액 환불됩니다.</li>
            </ul>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">제8조 (청약철회 및 수강 취소·환불 기준)</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>수업 시작일 기준 3일 전 자정까지 취소: 결제 금액의 100% 환불</li>
              <li>수업 시작일 기준 2일 전 ~ 전날 취소: 결제 금액의 50% 환불 <strong>[검토 필요]</strong></li>
              <li>수업 당일 취소 또는 사전 연락 없는 불참(노쇼): 환불 불가 (0%) <strong>[검토 필요]</strong></li>
              <li>최소 인원 미달 폐강 또는 강사 사정으로 인한 수업 취소: 결제 금액의 100% 환불</li>
            </ul>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">제9조 (강사 정산 및 수수료)</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>플랫폼 및 공간 수수료는 총 결제 금액의 12%(부가세 포함, PG 수수료는 플랫폼 부담)이며, 강사에게는 수수료 12%를 뺀 금액(88%)을 정산합니다.</li>
              <li>개인 강사에 대한 원천징수(3.3%) 적용 여부 및 세금계산서 발행 절차는 세무 정책 확정 후 별도 고지합니다. <strong>[검토 필요]</strong></li>
              <li>정산금은 수업 종료일로부터 3일 후 확정되며, 확정일 이후 도래하는 첫 번째 수요일에 강사가 등록한 계좌로 지급합니다.</li>
            </ul>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">제10조 (분쟁 해결 및 관할)</h2>
            <p>
              이 약관은 대한민국 법령을 따르며, 서비스 이용과 관련하여 분쟁이 발생한 경우 민사소송법상의 관할 법원에서 해결합니다.
            </p>
          </section>
        </article>
      </main>

      <MogangFooter />
    </div>
  )
}
