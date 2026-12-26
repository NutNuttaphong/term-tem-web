import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { AlertCircle, HeartHandshake, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import { ApiError } from '../../api/client';
import { getDefaultRouteForRole } from '../../types/domain';

const loginSchema = z.object({
  email: z.string().email('รูปแบบอีเมลไม่ถูกต้อง'),
  password: z.string().min(6, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'),
});

const SHOW_DEMO_ACCOUNTS =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_ACCOUNTS === 'true';

const DEMO_ACCOUNTS = [
  { label: 'ระบบ 1: เด็กและผู้ปกครอง', email: 'guardian@termtem.local' },
  { label: 'ระบบ 2: ข่ายงานสังคม (อสม.)', email: 'volunteer@termtem.local' },
  { label: 'ระบบ 3: ทีมผู้ให้บริการ 4 มิติ', email: 'worker@termtem.local' },
  { label: 'ระบบ 4: ผู้บริหารท้องถิ่น/อำเภอ', email: 'district@termtem.local' },
  { label: 'ระบบ 5: คณะกรรมการจังหวัด', email: 'province@termtem.local' },
  { label: 'ผู้ดูแลระบบกลาง (Admin)', email: 'admin@termtem.local' },
];

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState(
    searchParams.get('email') || (SHOW_DEMO_ACCOUNTS ? 'worker@termtem.local' : ''),
  );
  const [password, setPassword] = useState(SHOW_DEMO_ACCOUNTS ? 'TermTem@2026' : '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email: email.trim(), password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'ข้อมูลไม่ถูกต้อง');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(parsed.data.email, parsed.data.password);
      toast.success(`เข้าสู่ระบบสำเร็จ ยินดีต้อนรับคุณ ${user.fullName}`);
      navigate(getDefaultRouteForRole(user.role));
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบว่าเปิด term-tem-api แล้ว';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-teal-50 via-slate-50 to-amber-50/40 p-4">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-8">
        <div className="mb-6 text-center">
          <Link
            to="/iam/landing"
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-sm"
          >
            <HeartHandshake className="h-6 w-6" />
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            เข้าสู่ระบบเติมเต็ม (5 ระบบ)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            ระบบจะพาไปยังพอร์ทัลตามบทบาทสิทธิ์ของคุณโดยอัตโนมัติ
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
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              อีเมลผู้ใช้งาน
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 py-2.5 pr-4 pl-10 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 focus:outline-none"
                placeholder="name@termtem.local"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              รหัสผ่าน
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 py-2.5 pr-4 pl-10 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 focus:outline-none"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
          >
            {submitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
          </button>
        </form>

        {SHOW_DEMO_ACCOUNTS && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="mb-2.5 text-xs font-semibold text-slate-500">
              เลือกทดลองเข้าใช้งานทั้ง 5 ระบบ (โหมดพัฒนา / ทดสอบ):
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('TermTem@2026');
                    setError(null);
                  }}
                  className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                    email === acc.email
                      ? 'border-teal-500 bg-teal-50 text-teal-900'
                      : 'border-slate-200 text-slate-700 hover:border-teal-300 hover:bg-teal-50/50'
                  }`}
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          ยังไม่มีบัญชีเครือข่าย?{' '}
          <Link
            to="/iam/register"
            className="font-semibold text-teal-700 hover:underline"
          >
            ลงทะเบียนใหม่
          </Link>
        </p>
      </div>
    </div>
  );
}
