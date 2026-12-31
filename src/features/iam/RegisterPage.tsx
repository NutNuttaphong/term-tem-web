import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { TermTemLogo } from '../../components/TermTemLogo';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import { ApiError, familyApi } from '../../api/client';
import {
  getDefaultRouteForRole,
  type Dimension,
  type UserRole,
} from '../../types/domain';

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'กรุณากรอกชื่อ-นามสกุลอย่างน้อย 2 ตัวอักษร'),
  email: z.string().trim().email('รูปแบบอีเมลไม่ถูกต้อง'),
  password: z.string().min(8, 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร'),
  areaCode: z.string().trim().optional(),
  district: z.string().trim().optional(),
  organization: z.string().trim().optional(),
});

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Exclude<UserRole, 'ADMIN'>>('GUARDIAN');
  const [specialtyDimension, setSpecialtyDimension] =
    useState<Dimension>('SOCIAL');
  const [areaCode, setAreaCode] = useState('UBN-01');
  const [district, setDistrict] = useState('เมืองอุบลราชธานี');
  const [province, setProvince] = useState('อุบลราชธานี');
  const [organization, setOrganization] = useState('');
  const [pdpaAccepted, setPdpaAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingSuccess, setPendingSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: areas = [] } = useQuery({
    queryKey: ['public-areas'],
    queryFn: familyApi.publicAreas,
    staleTime: 5 * 60_000,
  });

  const handleSelectArea = (nextCode: string) => {
    setAreaCode(nextCode);
    const matched = areas.find((a) => a.areaCode === nextCode);
    if (matched) {
      setDistrict(matched.district);
      setProvince(matched.province);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!pdpaAccepted) {
      setError('กรุณายืนยันความยินยอมนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) ก่อนลงทะเบียน');
      return;
    }

    const parsed = registerSchema.safeParse({
      fullName,
      email,
      password,
      areaCode,
      district,
      organization,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'ข้อมูลไม่ถูกต้อง');
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        password: parsed.data.password,
        role,
        specialtyDimension:
          role === 'CASE_WORKER' ? specialtyDimension : undefined,
        areaCode:
          role === 'PROVINCIAL_COMMITTEE'
            ? 'UBN-PROV'
            : parsed.data.areaCode || undefined,
        district:
          role === 'PROVINCIAL_COMMITTEE'
            ? 'ทุกอำเภอ'
            : parsed.data.district || undefined,
        province: province.trim() || undefined,
        organization: parsed.data.organization || undefined,
        pdpaAccepted: true,
      });

      if (result.pendingApproval) {
        setPendingSuccess(result.user.email);
        toast.info('ลงทะเบียนสำเร็จ บัญชีของคุณอยู่ระหว่างรอผู้ดูแลระบบอนุมัติสิทธิ์');
        return;
      }

      toast.success('ลงทะเบียนและเข้าสู่ระบบสำเร็จ');
      navigate(getDefaultRouteForRole(result.user.role));
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'ไม่สามารถลงทะเบียนได้';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (pendingSuccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-teal-50 via-slate-50 to-amber-50/40 p-4">
        <div className="w-full max-w-md rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <Clock className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            ส่งคำขอลงทะเบียนเรียบร้อยแล้ว
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            บัญชี <strong>{pendingSuccess}</strong> อยู่ในสถานะ{' '}
            <span className="font-semibold text-amber-700">รออนุมัติสิทธิ์ (PENDING)</span>{' '}
            ตามมาตรการความปลอดภัย PDPA กรุณารอผู้ดูแลระบบกลางตรวจสอบและเปิดใช้งาน
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/iam/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              กลับหน้าเข้าสู่ระบบ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3F5FA] p-4">
      <div className="tt-card-shadow w-full max-w-lg overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
        <div className="tt-hero-gradient px-7 py-6 text-center text-white">
          <Link to="/iam/landing" className="inline-block">
            <TermTemLogo variant="card" className="px-4 py-3" />
          </Link>
          <h1 className="mt-3 text-2xl font-bold">
            ลงทะเบียนเครือข่ายเติมเต็ม
          </h1>
          <p className="mt-1 text-xs font-light text-white/90">
            เลือกบทบาทใน 5 ระบบนิเวศคุ้มครองเด็ก
          </p>
        </div>
        <div className="p-7 sm:p-8">

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="reg-fullname"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              ชื่อ-นามสกุล
            </label>
            <input
              id="reg-fullname"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              placeholder="เช่น นางสาวสมใจ ดูแลเด็ก"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="reg-email"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                อีเมล
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                placeholder="user@domain.th"
              />
            </div>
            <div>
              <label
                htmlFor="reg-password"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                placeholder="••••••••"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="reg-role"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                บทบาทใน 5 ระบบ
              </label>
              <select
                id="reg-role"
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as Exclude<UserRole, 'ADMIN'>)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="GUARDIAN">ระบบ 1: เด็กและผู้ปกครอง (ใช้งานได้ทันที)</option>
                <option value="VOLUNTEER">ระบบ 2: ข่ายงานสังคม (รออนุมัติ)</option>
                <option value="CASE_WORKER">ระบบ 3: ทีมผู้ให้บริการ 4 มิติ (รออนุมัติ)</option>
                <option value="LOCAL_EXECUTIVE">ระบบ 4: ผู้บริหารท้องถิ่น/อำเภอ (รออนุมัติ)</option>
                <option value="PROVINCIAL_COMMITTEE">ระบบ 5: คณะกรรมการจังหวัด (รออนุมัติ)</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="reg-area"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                พื้นที่คุ้มครอง / เขตปฏิบัติงาน
              </label>
              {areas.length > 0 ? (
                <select
                  id="reg-area"
                  value={areaCode}
                  onChange={(e) => handleSelectArea(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#29977B] focus:outline-none"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.areaCode}>
                      ต.{a.subdistrict} อ.{a.district} ({a.areaCode})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="reg-area"
                  type="text"
                  value={areaCode}
                  onChange={(e) => setAreaCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  placeholder="UBN-01"
                />
              )}
            </div>
          </div>

          {role === 'CASE_WORKER' && (
            <div>
              <label
                htmlFor="reg-specialty"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                มิติวิชาชีพที่รับผิดชอบ (สำหรับทีมผู้ให้บริการ 4 มิติ)
              </label>
              <select
                id="reg-specialty"
                value={specialtyDimension}
                onChange={(e) =>
                  setSpecialtyDimension(e.target.value as Dimension)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="EDUCATION">ด้านการเรียนรู้ (ครู / กศน.)</option>
                <option value="SOCIAL">ด้านสังคมสงเคราะห์ (พมจ. / ฝ่ายพัฒนาฯ)</option>
                <option value="LIVELIHOOD">ด้านอาชีพและความเป็นอยู่</option>
                <option value="HEALTH">ด้านสุขภาพ (พยาบาล / รพ.สต.)</option>
              </select>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {role === 'PROVINCIAL_COMMITTEE' ? (
              <div>
                <label
                  htmlFor="reg-province"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  จังหวัดที่รับผิดชอบ (ครอบคลุมทุกอำเภอ)
                </label>
                <input
                  id="reg-province"
                  type="text"
                  required
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  placeholder="เช่น อุบลราชธานี"
                />
              </div>
            ) : (
              <div>
                <label
                  htmlFor="reg-district"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  อำเภอที่ปฏิบัติงาน
                </label>
                <input
                  id="reg-district"
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  placeholder="เช่น เมืองอุบลราชธานี / วารินชำราบ"
                />
              </div>
            )}
            <div>
              <label
                htmlFor="reg-org"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                {role === 'GUARDIAN'
                  ? 'ความสัมพันธ์กับบุตรหลาน (ไม่บังคับ)'
                  : 'หน่วยงาน / ชุมชน'}
              </label>
              <input
                id="reg-org"
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                placeholder={
                  role === 'GUARDIAN'
                    ? 'เช่น มารดา / บิดา / ยาย / ผู้ปกครอง'
                    : 'เช่น รพ.สต. ในเมือง / อปท. / พมจ.'
                }
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-teal-200/80 bg-teal-50/60 p-3 text-xs leading-relaxed text-slate-700">
            <input
              type="checkbox"
              checked={pdpaAccepted}
              onChange={(e) => setPdpaAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#29977B] focus:ring-[#29977B]"
            />
            <span>
              ข้าพเจ้ายินยอมให้ระบบเติมเต็มเก็บรวบรวมและประมวลผลข้อมูลส่วนบุคคลเพื่อการคุ้มครองเด็กและพัฒนาคุณภาพชีวิต 4 มิติ ตามนโยบาย <strong>PDPA (เวอร์ชัน 1.0)</strong>
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-[#29977B] py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-[#008D59] disabled:opacity-60"
          >
            {submitting ? 'กำลังสร้างบัญชี...' : 'ลงทะเบียน'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          มีบัญชีอยู่แล้ว?{' '}
          <Link
            to="/iam/login"
            className="font-semibold text-[#29977B] hover:text-[#008D59] hover:underline"
          >
            เข้าสู่ระบบ
          </Link>
        </p>
        </div>
      </div>
    </div>
  );
}
