import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  HeartHandshake,
  Users,
} from 'lucide-react';
import { dashboardApi } from '../../api/client';
import { RiskBadge, ScoreBar } from '../../components/Badges';
import { FourDimensionRadar } from '../../components/FourDimensionRadar';
import { DIMENSION_META, RISK_LABELS, type RiskLevel } from '../../types/domain';

export function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: dashboardApi.summary,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        ไม่สามารถโหลดข้อมูล Dashboard ได้ กรุณาลองใหม่อีกครั้ง
      </div>
    );
  }

  const kpis = [
    {
      label: 'เคสกลุ่มเปราะบางทั้งหมด',
      value: data.totals.beneficiaries,
      sub: `กำลังช่วยเหลือ ${data.totals.activeCases} เคส`,
      icon: Users,
      tone: 'bg-teal-50 text-teal-700',
    },
    {
      label: 'เคสเร่งด่วน (วิกฤต/เสี่ยงสูง)',
      value: data.totals.criticalAndHigh,
      sub: `วิกฤต ${data.riskCounts.CRITICAL} • เสี่ยงสูง ${data.riskCounts.HIGH}`,
      icon: AlertTriangle,
      tone: 'bg-rose-50 text-rose-700',
    },
    {
      label: 'ความคืบหน้าแผนรายปี',
      value: `${data.totals.planCompletionRate}%`,
      sub: `สำเร็จ ${data.totals.donePlanItems} / ${data.totals.totalPlanItems} กิจกรรม`,
      icon: ClipboardCheck,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'เคสสถานะปกติ / เฝ้าระวัง',
      value: data.riskCounts.LOW + data.riskCounts.MEDIUM,
      sub: `ปกติ ${data.riskCounts.LOW} • เฝ้าระวัง ${data.riskCounts.MEDIUM}`,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-700',
    },
  ];

  const riskOrder: RiskLevel[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  const totalForBar = Math.max(data.totals.beneficiaries, 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            ภาพรวมคุณภาพชีวิต 4 มิติ
          </h1>
          <p className="text-sm text-slate-500">
            สรุปสถานการณ์กลุ่มเปราะบางและการดำเนินงานแผนพัฒนาคุณภาพชีวิตรายปี
          </p>
        </div>
        <Link
          to="/cases"
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700"
        >
          <HeartHandshake className="h-4 w-4" />
          จัดการทะเบียนเคส
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {kpi.label}
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">
                    {kpi.value}
                  </p>
                </div>
                <div className={`rounded-xl p-2.5 ${kpi.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* 4-Dimension Average & Risk Distribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-7">
          <h2 className="text-base font-bold text-slate-900">
            คะแนนคุณภาพชีวิตเฉลี่ยแยก 4 มิติ
          </h2>
          <p className="mb-5 text-xs text-slate-500">
            คำนวณจากแบบประเมินภาวะคุกคามล่าสุดของแต่ละเคส (0–100 คะแนน)
          </p>

          <div className="grid items-center gap-6 md:grid-cols-12">
            <div className="md:col-span-5">
              <FourDimensionRadar
                current={data.dimensionAverages}
                currentLabel="ค่าเฉลี่ยทั้งระบบ"
              />
            </div>
            <div className="space-y-4 md:col-span-7">
              <ScoreBar
                label={DIMENSION_META.EDUCATION.label}
                score={data.dimensionAverages.education}
                colorClass={DIMENSION_META.EDUCATION.colorClass}
              />
              <ScoreBar
                label={DIMENSION_META.SOCIAL.label}
                score={data.dimensionAverages.social}
                colorClass={DIMENSION_META.SOCIAL.colorClass}
              />
              <ScoreBar
                label={DIMENSION_META.LIVELIHOOD.label}
                score={data.dimensionAverages.livelihood}
                colorClass={DIMENSION_META.LIVELIHOOD.colorClass}
              />
              <ScoreBar
                label={DIMENSION_META.HEALTH.label}
                score={data.dimensionAverages.health}
                colorClass={DIMENSION_META.HEALTH.colorClass}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900">
            สัดส่วนระดับความเสี่ยงในพื้นที่
          </h2>
          <p className="mb-5 text-xs text-slate-500">
            จัดลำดับความเร่งด่วนในการส่งต่อและคุ้มครองเด็ก
          </p>

          <div className="space-y-3.5">
            {riskOrder.map((level) => {
              const count = data.riskCounts[level];
              const pct = Math.round((count / totalForBar) * 100);
              return (
                <div
                  key={level}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <RiskBadge level={level} />
                    <span className="text-xs text-slate-500">
                      {RISK_LABELS[level]}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-base font-bold text-slate-900">
                      {count} เคส
                    </span>
                    <span className="ml-2 text-xs text-slate-500">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Urgent Cases Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              เคสเร่งด่วนที่ต้องติดตามใกล้ชิด
            </h2>
            <p className="text-xs text-slate-500">
              แสดงเคสระดับวิกฤตและเสี่ยงสูงที่ยังเปิดการช่วยเหลืออยู่
            </p>
          </div>
          <Link
            to="/cases"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
          >
            ดูทั้งหมด
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {data.urgentCases.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            ไม่มีเคสระดับวิกฤตหรือเสี่ยงสูงในขณะนี้
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500">
                  <th className="py-3 pr-3 font-semibold whitespace-nowrap">รหัสเคส</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">ชื่อ / ชื่อเล่น</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">พื้นที่</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">ระดับความเสี่ยง</th>
                  <th className="py-3 pl-3 text-right font-semibold whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.urgentCases.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-teal-50/30">
                    <td className="py-3.5 pr-3 align-middle font-mono text-xs font-semibold whitespace-nowrap text-teal-700">
                      {item.caseCode}
                    </td>
                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                      <div className="font-semibold text-slate-900">
                        {item.fullName}
                      </div>
                      {item.nickname && (
                        <div className="mt-0.5 text-xs text-slate-500">
                          ชื่อเล่น: {item.nickname}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3.5 align-middle text-xs whitespace-nowrap">
                      <div className="font-medium text-slate-700">
                        อ.{item.district}
                      </div>
                      <div className="mt-0.5 text-slate-500">
                        จ.{item.province}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                      <RiskBadge level={item.riskLevel} />
                    </td>
                    <td className="py-3.5 pl-3 text-right align-middle whitespace-nowrap">
                      <Link
                        to={`/cases/${item.id}`}
                        state={{ from: '/dashboard' }}
                        className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-teal-800 transition hover:bg-teal-100"
                      >
                        เปิดแฟ้ม 360°
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
