import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

function StepCircle({
  bg,
  children,
}: {
  bg: string;
  children: ReactNode;
}) {
  return (
    <div
      className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full"
      style={{ backgroundColor: bg }}
    >
      {children}
    </div>
  );
}

function StepItem({
  bg,
  label,
  icon,
}: {
  bg: string;
  label: string;
  icon: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start">
      <StepCircle bg={bg}>{icon}</StepCircle>
      <span className="mt-2.5 text-[14px] font-normal whitespace-nowrap text-black">
        {label}
      </span>
    </div>
  );
}

function StepChevron() {
  return (
    <div
      className="pointer-events-none absolute top-1/2 -right-[26px] z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#D0D0D0] bg-white text-[#252525] shadow-xs lg:flex"
      aria-hidden="true"
    >
      <ChevronRight className="h-4 w-4 stroke-[2.5]" />
    </div>
  );
}

export function WorkflowSection() {
  return (
    <section className="mt-4 bg-[#F3F5FA] px-4 py-12 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1060px]">
        {/* Row 1: Heading (2) + Step 1 (3) + Step 2 (2) + Step 3 (2) */}
        <div className="grid items-stretch gap-4 lg:grid-cols-9">
          <div className="flex items-center justify-center text-center lg:col-span-2">
            <h2 className="text-[22px] font-bold leading-snug text-black sm:text-[24px]">
              ขั้นตอนระบบงาน
              <br />
              แพลตฟอร์มเติมเต็ม
            </h2>
          </div>

          {/* Step 1 */}
          <div className="relative flex flex-col justify-between rounded-2xl bg-white px-6 py-5 lg:col-span-3">
            <div className="flex flex-wrap items-start gap-8">
              <StepItem
                bg="#EAF3FE"
                label="ลงทะเบียน"
                icon={
                  <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                    <rect x="6" y="5" width="16" height="22" rx="3" fill="#2563EB" />
                    <rect x="10" y="3" width="8" height="4" rx="1.5" fill="#1D4ED8" />
                    <rect x="9.5" y="11" width="9" height="2" rx="1" fill="#FFFFFF" />
                    <rect x="9.5" y="15.5" width="7" height="2" rx="1" fill="#FFFFFF" />
                    <rect x="9.5" y="20" width="5" height="2" rx="1" fill="#FFFFFF" />
                    <path
                      d="M25.5 14.5L28 17L20.5 24.5L17.5 25L18 22L25.5 14.5Z"
                      fill="#FACC15"
                      stroke="#CA8A04"
                      strokeWidth="1"
                      strokeLinejoin="round"
                    />
                  </svg>
                }
              />
              <StepItem
                bg="#EAF3FE"
                label="ตรวจสอบและให้สิทธิ์"
                icon={
                  <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                    <rect x="6" y="5" width="16" height="22" rx="3" fill="#2563EB" />
                    <rect x="10" y="3" width="8" height="4" rx="1.5" fill="#1D4ED8" />
                    <rect x="9.5" y="11" width="9" height="2" rx="1" fill="#FFFFFF" />
                    <rect x="9.5" y="15.5" width="6" height="2" rx="1" fill="#FFFFFF" />
                    <circle cx="22" cy="22" r="6" fill="#22C55E" stroke="#FFFFFF" strokeWidth="1.5" />
                    <path
                      d="M19.5 22L21.2 23.8L24.8 20.2"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                }
              />
            </div>
            <p className="mt-5 text-[17px] font-bold text-black">ขั้นตอนที่ 1</p>
            <StepChevron />
          </div>

          {/* Step 2 */}
          <div className="relative flex flex-col justify-between rounded-2xl bg-white px-6 py-5 lg:col-span-2">
            <StepItem
              bg="#E6F6FC"
              label="ลงทะเบียนเด็ก"
              icon={
                <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                  <circle cx="16" cy="12" r="6.5" fill="#FDBA74" />
                  <path
                    d="M11 10.5C11.5 7 14 5.5 16.5 6C19.5 6.5 21 8.5 21.5 10.5C19.5 9.2 13.5 9.2 11 10.5Z"
                    fill="#334155"
                  />
                  <circle cx="13.8" cy="12.2" r="1" fill="#1E293B" />
                  <circle cx="18.2" cy="12.2" r="1" fill="#1E293B" />
                  <path
                    d="M14.2 14.8C15 15.8 17 15.8 17.8 14.8"
                    stroke="#9A3412"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M9 26C9 21.8 12.1 19 16 19C19.9 19 23 21.8 23 26H9Z"
                    fill="#38BDF8"
                  />
                </svg>
              }
            />
            <p className="mt-5 text-[17px] font-bold text-black">ขั้นตอนที่ 2</p>
            <StepChevron />
          </div>

          {/* Step 3 */}
          <div className="flex flex-col justify-between rounded-2xl bg-white px-6 py-5 lg:col-span-2">
            <StepItem
              bg="#FCEBF2"
              label="ประเมินคุณภาพชีวิต"
              icon={
                <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                  <rect x="6" y="5" width="17" height="22" rx="3" fill="#93C5FD" />
                  <rect x="9" y="10" width="4" height="4" rx="1" fill="#22C55E" />
                  <rect x="15" y="11" width="5.5" height="2" rx="1" fill="#FFFFFF" />
                  <rect x="9" y="16" width="4" height="4" rx="1" fill="#F43F5E" />
                  <rect x="15" y="17" width="5.5" height="2" rx="1" fill="#FFFFFF" />
                  <path
                    d="M24.5 13L27 15.5L20 22.5L17 23L17.5 20L24.5 13Z"
                    fill="#EC4899"
                  />
                </svg>
              }
            />
            <p className="mt-5 text-[17px] font-bold text-black">ขั้นตอนที่ 3</p>
          </div>
        </div>

        {/* Row 2: Step 4 (3) + Step 5 (6) + Step 6 (3) */}
        <div className="mt-4 grid items-stretch gap-4 lg:grid-cols-12">
          {/* Step 4 */}
          <div className="relative flex flex-col justify-between rounded-2xl bg-white px-6 py-5 lg:col-span-3">
            <StepItem
              bg="#EAF3FE"
              label="ตรวจสอบข้อมูล"
              icon={
                <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                  <rect x="6" y="5" width="15" height="21" rx="3" fill="#2563EB" />
                  <rect x="9.5" y="3" width="8" height="4" rx="1.5" fill="#1D4ED8" />
                  <rect x="9.5" y="11" width="8" height="2" rx="1" fill="#FFFFFF" />
                  <rect x="9.5" y="15.5" width="5.5" height="2" rx="1" fill="#FFFFFF" />
                  <circle cx="21" cy="21" r="4.5" fill="#FFFFFF" stroke="#1E40AF" strokeWidth="2.2" />
                  <path d="M24.5 24.5L27.5 27.5" stroke="#1E40AF" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              }
            />
            <p className="mt-5 text-[17px] font-bold text-black">ขั้นตอนที่ 4</p>
            <StepChevron />
          </div>

          {/* Step 5 */}
          <div className="relative flex flex-col justify-between rounded-2xl bg-white px-6 py-5 lg:col-span-6">
            <div className="grid grid-cols-3 gap-4">
              <StepItem
                bg="#FDEEEB"
                label="วางแผนเป้าหมาย"
                icon={
                  <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                    <circle cx="16" cy="16" r="10.5" fill="#EF4444" />
                    <circle cx="16" cy="16" r="7" fill="#FFFFFF" />
                    <circle cx="16" cy="16" r="3.8" fill="#0EA5E9" />
                    <path d="M16 16L25 7" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
                    <path d="M22 7H25V10" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                }
              />
              <StepItem
                bg="#EAF5F1"
                label="ครอบครัวเข้าร่วม"
                icon={
                  <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                    <circle cx="11" cy="13" r="3.3" fill="#FDBA74" />
                    <path d="M6.5 24C6.5 20.5 8.5 18.5 11 18.5C13.5 18.5 15.5 20.5 15.5 24H6.5Z" fill="#0EA5E9" />
                    <circle cx="21" cy="13" r="3.3" fill="#FDBA74" />
                    <path d="M16.5 24C16.5 20.5 18.5 18.5 21 18.5C23.5 18.5 25.5 20.5 25.5 24H16.5Z" fill="#F97316" />
                    <circle cx="16" cy="16" r="2.6" fill="#FED7AA" />
                    <path d="M12.5 25C12.5 22.3 14 20.8 16 20.8C18 20.8 19.5 22.3 19.5 25H12.5Z" fill="#22C55E" />
                    <path
                      d="M16 9.8C16 9.8 13.5 8.2 13.5 6.8C13.5 5.9 14.2 5.3 15 5.3C15.5 5.3 15.8 5.6 16 5.9C16.2 5.6 16.5 5.3 17 5.3C17.8 5.3 18.5 5.9 18.5 6.8C18.5 8.2 16 9.8 16 9.8Z"
                      fill="#EF4444"
                    />
                  </svg>
                }
              />
              <StepItem
                bg="#EDF7EE"
                label="เริ่มแผน"
                icon={
                  <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                    <rect x="6" y="7" width="20" height="19" rx="3" fill="#E2E8F0" />
                    <path d="M6 10C6 8.34315 7.34315 7 9 7H23C24.6569 7 26 8.34315 26 10V12H6V10Z" fill="#EF4444" />
                    <rect x="9.5" y="15" width="5" height="3" rx="1" fill="#22C55E" />
                    <rect x="16" y="15" width="6.5" height="3" rx="1" fill="#3BAB80" />
                    <rect x="9.5" y="20" width="9" height="3" rx="1" fill="#F59E0B" />
                  </svg>
                }
              />
            </div>
            <p className="mt-5 text-[17px] font-bold text-black">ขั้นตอนที่ 5</p>
            <StepChevron />
          </div>

          {/* Step 6 */}
          <div className="flex flex-col justify-between rounded-2xl bg-white px-6 py-5 lg:col-span-3">
            <StepItem
              bg="#FDF1E8"
              label="ติดตามผล"
              icon={
                <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                  <path
                    d="M9 23H18.5C20.5 23 22 21.5 22 19.5C22 17.5 20.5 16 18.5 16H13.5C11.5 16 10 14.5 10 12.5"
                    stroke="#334155"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M10 6C7.8 6 6 7.8 6 10C6 12.8 10 16.5 10 16.5C10 16.5 14 12.8 14 10C14 7.8 12.2 6 10 6Z"
                    fill="#F97316"
                  />
                  <circle cx="10" cy="10" r="1.8" fill="#FFFFFF" />
                  <path d="M22 18V25" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M22 18L27 20L22 22V18Z" fill="#22C55E" />
                </svg>
              }
            />
            <p className="mt-5 text-[17px] font-bold text-black">ขั้นตอนที่ 6</p>
          </div>
        </div>
      </div>
    </section>
  );
}
