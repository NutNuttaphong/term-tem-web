import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../../api/client';
import { TermTemLogo } from '../../components/TermTemLogo';
import { WorkflowSection } from '../../components/WorkflowSection';
import { useAuth } from '../../stores/auth-context';
import { getDefaultRouteForRole } from '../../types/domain';

const ECOSYSTEM_ROLES = [
  {
    step: '01',
    title: 'เด็กและผู้ปกครอง',
    subtitle: '( พ่อแม่ ครอบครัว และบุตรหลาน )',
    image: '/images/partner-family.jpg',
    bullets: [
      'ตระหนักภาวะคุกคามคุณภาพชีวิต',
      'ร่วมจัดวางแผนบริการ',
      'ติดตามผลบริการและมีความรอบรู้',
    ],
  },
  {
    step: '02',
    title: 'ข่ายงานสังคม',
    subtitle: '( ผู้นำชุมชน, อสม. และจิตอาสา )',
    image: '/images/partner-network.jpg',
    bullets: [
      'ประเมินภาวะคุกคามคุณภาพชีวิตเด็ก',
      'ประสานความเข้าใจกับผู้ปกครองและเด็ก',
      'ผู้ช่วยพาเข้าบริการ',
    ],
  },
  {
    step: '03',
    title: 'ทีมผู้ให้บริการ 4 มิติ',
    subtitle: '( ครู, พยาบาล, ฝ่ายพัฒนาฯ )',
    image: '/images/partner-providers.jpg',
    bullets: [
      'ประเมินภาวะคุกคามคุณภาพชีวิตเด็ก',
      'ออกแบบแผนและจัดบริการร่วม (JOS)',
      'ติดตามผล',
    ],
  },
  {
    step: '04',
    title: 'ผู้บริหารระดับ ท้องถิ่น อำเภอ',
    subtitle: '( นายกฯ นายอำเภอ ผอ.รพ. สสอ. )',
    image: '/images/partner-district.jpg',
    bullets: [
      'ขยายพื้นที่คุ้มครองเด็ก',
      'วิเคราะห์ปัญหาความต้องการของเด็ก',
      'ประสานกำกับการจัดบริการ 4 มิติ',
      'นำเสนอข่าวสารการคุ้มครองเด็ก',
    ],
  },
  {
    step: '05',
    title: 'คณะกรรมการคุ้มครองเด็ก',
    subtitle: '( ผู้จัดวางและกำกับนโยบายระดับจังหวัด )',
    image: '/images/partner-province.jpg',
    bullets: [
      'กำกับนโยบายความก้าวหน้าและข้อจำกัดการจัดบริการ 4 มิติ',
      'วางนโยบายยุทธศาสตร์ แผนงานและงบประมาณที่เท่าทันภาวะฉุกเฉิน',
    ],
  },
];

function BidirectionalArrowConnector() {
  return (
    <div
      className="relative z-10 -my-3.5 flex items-center justify-center"
      aria-hidden="true"
    >
      <svg width="68" height="44" viewBox="0 0 68 44" fill="none">
        <path
          d="M22 4L33 17H26.5V39H17.5V17H11L22 4Z"
          fill="#F7CE4A"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M46 40L35 27H41.5V5H50.5V27H57L46 40Z"
          fill="#3BAB80"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function LandingPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [checkingSession, setCheckingSession] = useState(false);

  const handleEnterSystem = async () => {
    if (!user) {
      navigate('/iam/login');
      return;
    }

    setCheckingSession(true);
    try {
      const profile = await authApi.me();
      navigate(getDefaultRouteForRole(profile.role));
    } catch {
      // If session verification fails (expired/invalid token), always bounce straight to login
      navigate('/iam/login', { replace: true });
    } finally {
      setCheckingSession(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-black">
      {/* 1. Split Hero Banner — Above-the-fold responsive fit (QA-N7) */}
      <section className="grid min-h-[480px] lg:min-h-[540px] lg:max-h-[640px] lg:grid-cols-7">
        {/* Left Emerald Gradient Panel (4/7 width + 10px #3BA184 right border) */}
        <div className="tt-hero-gradient flex flex-col justify-center px-8 py-8 text-white sm:px-14 lg:col-span-4 lg:border-r-[10px] lg:border-[#3BA184] lg:px-16 lg:py-10">
          <div className="max-w-2xl">
            <TermTemLogo variant="card" />

            <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl lg:text-[38px] lg:leading-tight">
              แพลตฟอร์ม “เติมเต็ม”
            </h1>

            <p className="mt-3 text-sm leading-relaxed font-light text-white/95 sm:text-base lg:text-[16.5px]">
              <strong className="font-bold">ข่ายงานสังคมในระบบดิจิทัล</strong>{' '}
              สำหรับเชื่อมโยงแลกเปลี่ยนข้อมูลข่าวสาร และประมวลข่าวสารให้เป็น{' '}
              <strong className="font-bold">“แผนพัฒนาคุณภาพชีวิตรายปี”</strong>{' '}
              ระหว่างผู้ให้บริการสังคม 4 มิติ ผู้นำชุมชน อาสาสมัคร (ข่ายงานสังคม)
              กับผู้ปกครองและเด็กเปราะบาง ให้ร่วมกันวางเป้าหมายพัฒนาคุณภาพชีวิตรายปี
              ที่คำนึงถึงความเร่งด่วนและความซับซ้อนในการปกป้องคุ้มครองเด็ก
              จัดวางเป็นชุดร่วมข่ายงานให้บริการ 4 มิติ
              โดยผู้ปกครองและเด็กเห็นชอบและร่วมจัดการจนบรรลุผลสัมฤทธิ์ในเวลาที่กำหนด
            </p>

            <div className="mt-5">
              <button
                type="button"
                disabled={loading || checkingSession}
                onClick={() => void handleEnterSystem()}
                className="inline-flex cursor-pointer items-center justify-center rounded-full border-2 border-white bg-transparent px-20 py-2 text-lg font-normal text-white transition hover:bg-white hover:text-[#008D59] disabled:opacity-70"
              >
                {checkingSession
                  ? 'กำลังตรวจสอบสิทธิ์...'
                  : user
                    ? 'เข้าสู่ระบบงาน'
                    : 'เข้าสู่ระบบ'}
              </button>
            </div>
          </div>
        </div>

        {/* Right Pure-White Seamless Illustration Panel (3/7 width, full-bleed width, bottom-aligned) */}
        <div className="flex items-end overflow-hidden bg-white lg:col-span-3">
          <img
            src="/images/hero-landing-vector.jpg"
            alt="เครือข่ายครอบครัวและชุมชนร่วมเติมเต็มคุณภาพชีวิตเด็กไทย"
            className="block h-full w-full object-cover object-bottom"
          />
        </div>
      </section>

      {/* 2. Platform Overview: 5 Stacked Role Cards with Bidirectional Connectors */}
      <section className="mx-auto max-w-[1040px] px-4 py-14 sm:px-6">
        <div className="flex flex-col items-center text-center">
          <span className="tt-pill-tag inline-block rounded-full px-5 py-1.5 text-sm font-medium">
            พลิกโฉมการพัฒนาคุณภาพชีวิตเด็กเปราะบาง
          </span>
          <h2 className="mt-3 text-3xl font-bold text-black sm:text-4xl">
            ภาพรวมแพลตฟอร์มเติมเต็ม
          </h2>
          <div className="tt-divider-gradient mt-5 h-1 w-full rounded-full" />
        </div>

        <div className="mt-8 flex flex-col">
          {ECOSYSTEM_ROLES.map((role, idx) => (
            <div key={role.step}>
              <div className="tt-card-shadow grid overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white md:grid-cols-2">
                {/* Left Mint-to-Peach Wash Illustration Pane */}
                <div className="tt-card-wash flex items-center justify-center p-6 md:min-h-[205px]">
                  <img
                    src={role.image}
                    alt={role.title}
                    loading="lazy"
                    className="h-40 w-40 rounded-2xl object-cover shadow-xs"
                  />
                </div>

                {/* Right Crisp White Role Detail Pane */}
                <div className="flex flex-col justify-center bg-white px-7 py-6 sm:px-10">
                  <div className="text-center">
                    <h3 className="text-lg font-bold text-black">
                      {role.title}
                    </h3>
                    <p className="mt-0.5 text-sm font-normal text-black">
                      {role.subtitle}
                    </p>
                  </div>
                  <ul className="mt-4 space-y-1.5 text-sm font-light text-black sm:text-[15px]">
                    {role.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2.5">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-black" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {idx < ECOSYSTEM_ROLES.length - 1 && (
                <BidirectionalArrowConnector />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 3. 6-Step Workflow Section (#F3F5FA) */}
      <WorkflowSection />

      {/* 4. Solid Emerald Footer Banner (#29977B) */}
      <footer className="bg-[#29977B] py-2.5 text-center text-sm font-light text-white">
        เติมเต็ม Copyright © 2026 All Rights Reserved
      </footer>
    </div>
  );
}
