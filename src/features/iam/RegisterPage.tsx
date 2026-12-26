import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Clock, HeartHandshake } from 'lucide-react';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import { ApiError } from '../../api/client';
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
  const [organization, setOrganization] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pendingSuccess, setPendingSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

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
        areaCode: parsed.data.areaCode || undefined,
        district: parsed.data.district || undefined,
        organization: parsed.data.organization || undefined,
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
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-teal-50 via-slate-50 to-amber-50/40 p-4">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-8">
        <div className="mb-6 text-center">
          <Link
            to="/iam/landing"
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white"
          >
            <HeartHandshake className="h-6 w-6" />
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            ลงทะเบียนเครือข่ายเติมเต็ม
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            เลือกบทบาทใน 5 ระบบนิเวศคุ้มครองเด็ก
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              ชื่อ-นามสกุล
            </label>
            <input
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
              <label className="mb-1 block text-sm font-medium text-slate-700">
                อีเมล
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                placeholder="user@domain.th"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)
              </label>
              <input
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
              <label className="mb-1 block text-sm font-medium text-slate-700">
                บทบาทใน 5 ระบบ
              </label>
              <select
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
              <label className="mb-1 block text-sm font-medium text-slate-700">
                รหัสพื้นที่ปฏิบัติงาน
              </label>
              <input
                type="text"
                value={areaCode}
                onChange={(e) => setAreaCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                placeholder="UBN-01"
              />
            </div>
          </div>

          {role === 'CASE_WORKER' && (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                มิติวิชาชีพที่รับผิดชอบ (สำหรับทีมผู้ให้บริการ 4 มิติ)
              </label>
              <select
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
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                อำเภอที่ปฏิบัติงาน
              </label>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                placeholder="เช่น เมืองอุบลราชธานี / วารินชำราบ"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                หน่วยงาน / ชุมชน
              </label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                placeholder="เช่น รพ.สต. ในเมือง / อปท. / พมจ."
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
          >
            {submitting ? 'กำลังสร้างบัญชี...' : 'ลงทะเบียน'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          มีบัญชีอยู่แล้ว?{' '}
          <Link
            to="/iam/login"
            className="font-semibold text-teal-700 hover:underline"
          >
            เข้าสู่ระบบ
          </Link>
        </p>
      </div>
    </div>
  );
}
