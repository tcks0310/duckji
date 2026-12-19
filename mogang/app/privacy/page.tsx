"use client"

import React from "react"
import Link from "next/link"
import { MogangHeader, MogangFooter, FOCUS_RING } from "@/components/mogang-ui"

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1f2937] overflow-x-hidden">
      <MogangHeader activeTab="legal" />

      <main className="max-w-[1080px] mx-auto px-4 sm:px-6 pt-8 space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/terms/"
            className={`px-4 py-2 rounded-xl text-sm font-bold bg-white text-gray-700 border border-gray-300 hover:text-gray-900 ${FOCUS_RING}`}
          >
            서비스 이용약관
          </Link>
          <Link
            href="/privacy/"
            aria-current="page"
            className={`px-4 py-2 rounded-xl text-sm font-bold bg-teal-700 text-white ${FOCUS_RING}`}
          >
            개인정보처리방침
          </Link>
        </div>

        <article className="p-6 sm:p-10 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-6">
          <header className="pb-5 border-b border-gray-200 space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
              모강(모두의 강의) 개인정보처리방침
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
              <span>운영사: 주식회사 시야 (SIAA Co., Ltd.)</span>
              <span>도메인: https://mogang.siaa.kr</span>
              <span>버전 · 시행일: 초안 [검토 필요]</span>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-semibold">
              본 문서는 법무 검토 중인 초안이며, 아직 확정되지 않은 수탁사·책임자 항목은 [검토 필요]로 표시되어 있습니다.
            </div>
          </header>

          <p className="text-base text-gray-800 leading-relaxed">
            주식회사 시야(이하 &quot;회사&quot;)는 「개인정보 보호법」 등 관련 법령에 따라 모강(모두의 강의, https://mogang.siaa.kr) 이용자의 개인정보를 보호하고 관련 고충을 신속하게 처리하기 위하여 다음과 같이 개인정보처리방침을 수립·공개합니다.
          </p>

          <section className="space-y-3 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">1. 처리하는 개인정보 항목 및 이용 목적</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border border-gray-200">
                <thead className="bg-gray-100 text-gray-900 font-bold">
                  <tr>
                    <th className="p-3 border border-gray-200">구분</th>
                    <th className="p-3 border border-gray-200">수집 항목</th>
                    <th className="p-3 border border-gray-200">이용 목적</th>
                    <th className="p-3 border border-gray-200">필수/선택</th>
                  </tr>
                </thead>
                <tbody className="text-gray-800">
                  <tr>
                    <td className="p-3 border border-gray-200 font-semibold">회원가입·로그인</td>
                    <td className="p-3 border border-gray-200">이름(닉네임), 이메일, 비밀번호(암호화 해시), 소셜 로그인 식별값</td>
                    <td className="p-3 border border-gray-200">회원 식별, 로그인 유지(HttpOnly 쿠키), 공지사항 전달</td>
                    <td className="p-3 border border-gray-200">필수</td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200 font-semibold">수강 신청·결제 (수강생)</td>
                    <td className="p-3 border border-gray-200">신청자 성함, 휴대폰 번호, 이메일(선택), 강사 전달 메모(선택), 결제 승인 식별번호(paymentId)</td>
                    <td className="p-3 border border-gray-200">수강 예약 확인, 수업 안내 및 폐강·환불 처리</td>
                    <td className="p-3 border border-gray-200">필수(이메일·메모 선택)</td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200 font-semibold">강의 개설·정산 (강사)</td>
                    <td className="p-3 border border-gray-200">강사명, 연락처(휴대폰), 개인/사업자 구분, 사업자등록번호(해당 시), 정산 은행명·계좌번호·예금주명(암호화 저장)</td>
                    <td className="p-3 border border-gray-200">강의 개설 심사, 수강료 정산금(88%) 지급, 세무 신고 [검토 필요]</td>
                    <td className="p-3 border border-gray-200">필수</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">2. 개인정보의 보유 및 이용 기간</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>회원 정보: 회원 탈퇴 시까지 보관하며, 탈퇴 즉시 지체 없이 파기합니다.</li>
              <li>법령에 따른 보관(전자상거래법 등): 계약 또는 청약철회 등에 관한 기록 5년, 대금결제 및 재화 등의 공급에 관한 기록 5년, 소비자의 불만 또는 분쟁처리에 관한 기록 3년, 접속 로그 기록 3개월(통신비밀보호법).</li>
            </ul>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">3. 개인정보의 제3자 제공 (강사 제공 및 자동 가림 조치)</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>회사는 수강생이 수강 신청 시 동의한 경우에 한하여, 원활한 수업 진행 및 출석 확인을 위해 해당 클래스의 담당 강사에게 수강생 성함과 연락처를 제공합니다.</li>
              <li><strong>개인정보 보호 조치:</strong> 수강생의 연락처는 해당 클래스의 강사에게만 열람되며, 수업 종료 시각 이후에는 화면에서 자동으로 가림(마스킹) 처리됩니다.</li>
            </ul>
          </section>

          <section className="space-y-3 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">4. 개인정보 처리 위탁</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border border-gray-200">
                <thead className="bg-gray-100 text-gray-900 font-bold">
                  <tr>
                    <th className="p-3 border border-gray-200">수탁 업체</th>
                    <th className="p-3 border border-gray-200">위탁 업무 내용</th>
                  </tr>
                </thead>
                <tbody className="text-gray-800">
                  <tr>
                    <td className="p-3 border border-gray-200 font-semibold">Amazon Web Services (AWS) / Vercel</td>
                    <td className="p-3 border border-gray-200">클라우드 서버·데이터베이스 운영 및 웹 호스팅</td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200 font-semibold">포트원(코리아포트원) 및 연결 PG사 [검토 필요]</td>
                    <td className="p-3 border border-gray-200">수강료 전자결제(신용카드·실시간 계좌이체) 및 결제 취소 처리</td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-gray-200 font-semibold">솔라피 (도입 시) [검토 필요]</td>
                    <td className="p-3 border border-gray-200">수강 신청·폐강 안내 문자/알림톡 발송</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">5. 개인정보의 안전성 확보 조치</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li><strong>정산 계좌 및 연락처 암호화:</strong> 강사의 정산 계좌번호·예금주명 및 연락처는 AES-256-GCM 방식으로 암호화하여 데이터베이스에 저장하며, 화면 및 API 응답에는 은행명과 계좌번호 뒤 4자리만 표시합니다.</li>
              <li><strong>세션 보안:</strong> 로그인 인증 토큰은 브라우저 `localStorage`에 저장하지 않고 `HttpOnly` 보안 쿠키로만 관리합니다.</li>
              <li><strong>계좌 변경 시 재확인:</strong> 정산 입금 계좌 변경 시 본인 계정 비밀번호 재확인을 거칩니다.</li>
            </ul>
          </section>

          <section className="space-y-2 text-base text-gray-800 leading-relaxed">
            <h2 className="text-lg font-bold text-gray-900">6. 개인정보 보호책임자 및 문의처</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>개인정보 보호책임자: 이예인 대표 / 담당부서: 모강(MOGANG) 플랫폼 운영팀 <strong>[검토 필요]</strong></li>
              <li>이메일: inc.siaa@gmail.com | 대표전화: 010-8894-2349</li>
              <li>주소: 서울특별시 강동구 고덕비즈밸리로 51, 아이파크더리버 651호 (주식회사 시야 서울지점)</li>
            </ul>
          </section>
        </article>
      </main>

      <MogangFooter />
    </div>
  )
}
