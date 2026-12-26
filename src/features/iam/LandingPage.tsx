import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  HeartHandshake,
  MapPin,
  Megaphone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { familyApi } from '../../api/client';
import { useAuth } from '../../stores/auth-context';
import {
  formatThaiDate,
  getDefaultRouteForRole,
  type NewsCategory,
  type ProtectionNews,
} from '../../types/domain';

const FOUR_DIMENSIONS = [
  {
    title: 'การเรียนรู้',
    desc: 'ส่งเสริมการเข้าเรียน ทุนการศึกษา และพัฒนาการเรียนรู้',
    image: '/images/dim-education.jpg',
    bg: 'bg-sky-50',
  },
  {
    title: 'สังคมสงเคราะห์',
    desc: 'คุ้มครองสิทธิ ความปลอดภัย และเชื่อมโยงสวัสดิการ',
    image: '/images/dim-social.jpg',
    bg: 'bg-violet-50',
  },
  {
    title: 'อาชีพและความเป็นอยู่',
    desc: 'สร้างความมั่นคงทางรายได้ อาหาร และที่อยู่อาศัย',
    image: '/images/dim-livelihood.jpg',
    bg: 'bg-amber-50',
  },
  {
    title: 'สุขภาพ',
    desc: 'ดูแลโภชนาการ พัฒนาการตามวัย และสุขภาพจิต',
    image: '/images/dim-health.jpg',
    bg: 'bg-emerald-50',
  },
];

const ECOSYSTEM_PARTNERS = [
  {
    step: '01',
    title: 'เด็กและผู้ปกครอง',
    desc: 'ตระหนักรู้ ร่วมวางแผน และติดตามผลบริการ',
    image: '/images/partner-family.jpg',
    bg: 'bg-emerald-50',
  },
  {
    step: '02',
    title: 'ข่ายงานสังคม',
    desc: 'ผู้นำชุมชน อสม. จิตอาสา ประสานและพาเข้าบริการ',
    image: '/images/partner-network.jpg',
    bg: 'bg-teal-50',
  },
  {
    step: '03',
    title: 'ทีมผู้ให้บริการ 4 มิติ',
    desc: 'ครู พยาบาล ฝ่ายพัฒนาฯ ออกแบบแผนบริการร่วม (JOS)',
    image: '/images/partner-providers.jpg',
    bg: 'bg-sky-50',
  },
  {
    step: '04',
    title: 'ผู้บริหารท้องถิ่น/อำเภอ',
    desc: 'ขยายพื้นที่คุ้มครอง กำกับบริการ และสื่อสารข่าวสาร',
    image: '/images/partner-district.jpg',
    bg: 'bg-amber-50',
  },
  {
    step: '05',
    title: 'คณะกรรมการจังหวัด',
    desc: 'กำกับนโยบายยุทธศาสตร์และงบประมาณภาวะฉุกเฉิน',
    image: '/images/partner-province.jpg',
    bg: 'bg-violet-50',
  },
];

const NEWS_META: Record<
  NewsCategory,
  {
    label: string;
    pillClass: string;
    coverClass: string;
    coverImage: string;
    icon: typeof Megaphone;
  }
> = {
  NEWS: {
    label: 'ข่าวประชาสัมพันธ์',
    pillClass: 'bg-teal-50 text-teal-800',
    coverClass: 'from-teal-600 to-emerald-500',
    coverImage: '/images/news-education.jpg',
    icon: Megaphone,
  },
  ALERT: {
    label: 'ประกาศเฝ้าระวัง',
    pillClass: 'bg-rose-50 text-rose-700',
    coverClass: 'from-rose-600 to-orange-500',
    coverImage: '/images/news-health.jpg',
    icon: AlertTriangle,
  },
  LITERACY: {
    label: 'คลังความรอบรู้',
    pillClass: 'bg-sky-50 text-sky-800',
    coverClass: 'from-sky-600 to-indigo-500',
    coverImage: '/images/news-literacy.jpg',
    icon: BookOpen,
  },
};

export function LandingPage() {
  const { user } = useAuth();
  const dashboardRoute = user ? getDefaultRouteForRole(user.role) : '/iam/login';

  const [categoryFilter, setCategoryFilter] = useState<NewsCategory | ''>('');
  const [visibleCount, setVisibleCount] = useState(6);
  const [selectedNews, setSelectedNews] = useState<ProtectionNews | null>(null);

  useEffect(() => {
    if (!selectedNews) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedNews(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNews]);

  const { data: newsList = [], isLoading: loadingNews } = useQuery({
    queryKey: ['public-news'],
    queryFn: () => familyApi.knowledge(),
    staleTime: 60_000,
  });

  const latestAlert = useMemo(
    () => newsList.find((item) => item.category === 'ALERT') ?? null,
    [newsList],
  );

  const filteredNews = useMemo(
    () =>
      categoryFilter
        ? newsList.filter((item) => item.category === categoryFilter)
        : newsList,
    [newsList, categoryFilter],
  );

  const featuredNews = filteredNews[0] ?? null;
  const secondaryNews = filteredNews.slice(1, 1 + visibleCount);
  const hasMoreNews = filteredNews.length > 1 + visibleCount;

  const handleSmoothScroll = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string,
  ) => {
    e.preventDefault();
    const target = document.getElementById(sectionId);
    if (!target) return;

    const headerOffset = 76;
    const startY = window.scrollY;
    const targetY =
      target.getBoundingClientRect().top + window.scrollY - headerOffset;
    const distance = targetY - startY;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo(0, targetY);
      return;
    }

    const speedPxPerSec = 1100;
    const duration = Math.max(120, (Math.abs(distance) / speedPxPerSec) * 1000);
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);

      window.scrollTo({
        top: startY + distance * progress,
        behavior: 'instant',
      });
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        window.history.replaceState(null, '', `#${sectionId}`);
      }
    };

    window.requestAnimationFrame(step);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Public Header */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/iam/landing" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-xs">
              <HeartHandshake className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-bold tracking-tight text-slate-900">
                เติมเต็ม
              </div>
              <div className="text-[11px] text-slate-500">
                แพลตฟอร์มพัฒนาคุณภาพชีวิตเด็กและครอบครัว
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a
              href="#news"
              onClick={(e) => handleSmoothScroll(e, 'news')}
              className="transition hover:text-teal-700"
            >
              ข่าวสารและประกาศ
            </a>
            <a
              href="#dimensions"
              onClick={(e) => handleSmoothScroll(e, 'dimensions')}
              className="transition hover:text-teal-700"
            >
              4 มิติคุณภาพชีวิต
            </a>
            <a
              href="#network"
              onClick={(e) => handleSmoothScroll(e, 'network')}
              className="transition hover:text-teal-700"
            >
              เครือข่ายเติมเต็ม
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to={dashboardRoute}
                className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700"
              >
                เข้าสู่พื้นที่ทำงาน
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/iam/register"
                  className="hidden rounded-full px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 sm:inline-block"
                >
                  ลงทะเบียน
                </Link>
                <Link
                  to="/iam/login"
                  className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700"
                >
                  เข้าสู่ระบบ
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Alert Ticker */}
      {latestAlert && (
        <div className="bg-rose-600 text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="font-semibold">ประกาศเฝ้าระวัง:</span>
              <span className="line-clamp-1">{latestAlert.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedNews(latestAlert)}
              className="shrink-0 font-semibold underline decoration-white/60 underline-offset-2 hover:decoration-white"
            >
              อ่านรายละเอียด
            </button>
          </div>
        </div>
      )}

      {/* Editorial Hero with Illustration */}
      <section className="bg-gradient-to-b from-teal-50/70 via-white to-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-12 sm:px-6 lg:grid-cols-12 lg:pt-14">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100/80 px-3.5 py-1 text-xs font-semibold text-teal-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              ข่ายงานสังคมดิจิทัลเพื่อเด็ก เยาวชน และครอบครัว
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl lg:leading-tight">
              ร่วมกัน <span className="text-teal-700">เติมเต็ม</span>{' '}
              คุณภาพชีวิตเด็กไทย
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              ศูนย์กลางข่าวสาร สิทธิสวัสดิการ ความรอบรู้สำหรับครอบครัว
              และการประสานงานช่วยเหลือเด็กกลุ่มเปราะบางครบทั้ง 4 มิติในพื้นที่ของคุณ
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#news"
                onClick={(e) => handleSmoothScroll(e, 'news')}
                className="inline-flex items-center gap-2 rounded-full bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
              >
                อ่านข่าวสารและสวัสดิการล่าสุด
              </a>
              <Link
                to={dashboardRoute}
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {user ? 'เข้าสู่ระบบงานของฉัน' : 'เข้าสู่ระบบสำหรับเครือข่าย'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-xl shadow-teal-900/10">
              <img
                src="/images/hero-termtem.jpg"
                alt="เครือข่ายชุมชนและครอบครัวร่วมเติมเต็มคุณภาพชีวิตเด็กไทย"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Public News & Magazine Section */}
      <section
        id="news"
        className="mx-auto max-w-6xl scroll-mt-20 px-4 py-10 sm:px-6"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <p className="text-xs font-bold tracking-wider text-teal-700 uppercase">
              ข่าวสารและสาระน่ารู้
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              ข่าวประชาสัมพันธ์และคลังความรอบรู้
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: '', label: 'ทั้งหมด' },
                { key: 'NEWS', label: 'ข่าวประชาสัมพันธ์' },
                { key: 'ALERT', label: 'ประกาศเฝ้าระวัง' },
                { key: 'LITERACY', label: 'คลังความรอบรู้' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key || 'ALL'}
                type="button"
                onClick={() => {
                  setCategoryFilter(tab.key);
                  setVisibleCount(6);
                }}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  categoryFilter === tab.key
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loadingNews ? (
          <div className="grid gap-6 md:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-64 animate-pulse rounded-3xl bg-slate-100"
              />
            ))}
          </div>
        ) : !featuredNews ? (
          <div className="rounded-3xl bg-slate-50 py-14 text-center text-sm text-slate-500">
            ยังไม่มีข่าวสารในหมวดหมู่นี้
          </div>
        ) : (
          <div className="space-y-8">
            {/* Featured Lead Story */}
            {(() => {
              const meta = NEWS_META[featuredNews.category];
              const CoverIcon = meta.icon;
              return (
                <article
                  onClick={() => setSelectedNews(featuredNews)}
                  className="group grid cursor-pointer overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs transition hover:shadow-lg md:grid-cols-12"
                >
                  <div className="relative min-h-60 overflow-hidden bg-slate-100 md:col-span-5">
                    <img
                      src={meta.coverImage}
                      alt={featuredNews.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/65 via-slate-900/15 to-transparent" />
                    <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-slate-900 shadow-xs">
                      <CoverIcon className="h-3.5 w-3.5 text-teal-700" />
                      ข่าวเด่น • {meta.label}
                    </span>
                    <div className="absolute right-4 bottom-4 left-4 text-white">
                      <p className="text-xs text-white/85">
                        พื้นที่: {featuredNews.district}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold">
                        {featuredNews.author?.organization || 'เครือข่ายเติมเต็ม'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between p-7 md:col-span-7">
                    <div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${meta.pillClass}`}
                        >
                          {meta.label}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatThaiDate(featuredNews.publishedAt)}
                        </span>
                      </div>

                      <h3 className="mt-3 text-xl font-bold leading-snug text-slate-900 transition group-hover:text-teal-700 sm:text-2xl">
                        {featuredNews.title}
                      </h3>

                      <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-slate-600">
                        {featuredNews.content}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <MapPin className="h-3.5 w-3.5" />
                        {featuredNews.district}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-teal-700 group-hover:translate-x-0.5 transition">
                        อ่านบทความฉบับเต็ม
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })()}

            {/* Editorial News Grid */}
            {secondaryNews.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {secondaryNews.map((item) => {
                  const meta = NEWS_META[item.category];
                  const Icon = meta.icon;
                  return (
                    <article
                      key={item.id}
                      onClick={() => setSelectedNews(item)}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs transition hover:-translate-y-1 hover:shadow-md"
                    >
                      <div className="relative h-44 overflow-hidden bg-slate-100">
                        <img
                          src={meta.coverImage}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/55 via-transparent to-transparent" />
                        <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800 shadow-xs">
                          <Icon className="h-3 w-3 text-teal-700" />
                          {meta.label}
                        </span>
                        <span className="absolute right-3 bottom-2.5 text-[11px] font-medium text-white">
                          {formatThaiDate(item.publishedAt)}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <h3 className="line-clamp-2 text-base font-bold leading-snug text-slate-900 transition group-hover:text-teal-700">
                            {item.title}
                          </h3>
                          <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600">
                            {item.content}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                          <span className="inline-flex items-center gap-1 truncate text-slate-500">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            {item.district}
                          </span>
                          <span className="shrink-0 font-semibold text-teal-700">
                            อ่านต่อ →
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {hasMoreNews && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 6)}
                  className="rounded-full border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  ดูข่าวสารเพิ่มเติม
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4 Dimensions Section */}
      <section
        id="dimensions"
        className="scroll-mt-20 border-y border-slate-100 bg-slate-50/70 py-14"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold tracking-wider text-teal-700 uppercase">
              4 มิติคุณภาพชีวิต
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">
              ดูแลเด็กและครอบครัวอย่างรอบด้าน
            </h2>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FOUR_DIMENSIONS.map((dim) => (
              <div
                key={dim.title}
                className="overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-xs"
              >
                <div className={`flex items-center justify-center p-4 ${dim.bg}`}>
                  <img
                    src={dim.image}
                    alt={dim.title}
                    loading="lazy"
                    className="h-36 w-36 rounded-2xl object-cover shadow-xs"
                  />
                </div>
                <div className="p-5 text-center">
                  <h3 className="text-base font-bold text-slate-900">
                    {dim.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {dim.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5-Partner Network Strip (Clean Public Presentation) */}
      <section
        id="network"
        className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6"
      >
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold tracking-wider text-teal-700 uppercase">
            เครือข่ายการทำงานร่วมกัน
          </p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">
            5 ภาคีเครือข่ายร่วมเติมเต็มในพื้นที่
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            เชื่อมโยงข้อมูลและบริการอย่างเป็นระบบตั้งแต่ระดับครอบครัวจนถึงระดับนโยบายจังหวัด
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {ECOSYSTEM_PARTNERS.map((partner) => (
            <div
              key={partner.step}
              className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs"
            >
              <div className={`flex items-center justify-center p-3.5 ${partner.bg}`}>
                <img
                  src={partner.image}
                  alt={partner.title}
                  loading="lazy"
                  className="h-32 w-32 rounded-2xl object-cover shadow-xs"
                />
              </div>
              <div className="p-4 text-center">
                <span className="text-[11px] font-bold text-teal-700">
                  ระดับที่ {partner.step}
                </span>
                <h3 className="mt-0.5 text-sm font-bold text-slate-900">
                  {partner.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  {partner.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-3xl bg-gradient-to-r from-teal-700 to-emerald-600 p-8 text-center text-white shadow-sm">
          <h3 className="text-xl font-bold">
            เป็นส่วนหนึ่งของเครือข่ายคุ้มครองเด็กในชุมชนของคุณ
          </h3>
          <p className="mx-auto mt-2 max-w-xl text-sm text-teal-50">
            สำหรับผู้ปกครอง อาสาสมัคร อสม. ครู พยาบาล เจ้าหน้าที่พัฒนาสังคม
            และผู้บริหารพื้นที่ สามารถเข้าสู่ระบบหรือลงทะเบียนร่วมเครือข่ายได้ที่นี่
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/iam/login"
              className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-teal-800 shadow-xs transition hover:bg-teal-50"
            >
              เข้าสู่ระบบเติมเต็ม
            </Link>
            <Link
              to="/iam/register"
              className="rounded-full border border-white/40 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              ลงทะเบียนร่วมเครือข่าย
            </Link>
          </div>
        </div>
      </section>

      {/* Public Footer */}
      <footer className="border-t border-slate-100 bg-slate-50 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6">
          <div className="flex items-center gap-2">
            <HeartHandshake className="h-4 w-4 text-teal-600" />
            <span className="font-semibold text-slate-700">
              แพลตฟอร์มเติมเต็ม (TermTem)
            </span>
            <span>• ข่ายงานสังคมดิจิทัลคุ้มครองและพัฒนาคุณภาพชีวิตเด็ก 4 มิติ</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
              คุ้มครองข้อมูลส่วนบุคคลตามหลัก PDPA
            </span>
          </div>
        </div>
      </footer>

      {/* Article Reader Modal */}
      {selectedNews && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setSelectedNews(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedNews.title}
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-56 overflow-hidden bg-slate-100">
              <img
                src={NEWS_META[selectedNews.category].coverImage}
                alt={selectedNews.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/30 to-transparent" />
              <button
                type="button"
                aria-label="ปิดหน้าต่างข่าว"
                onClick={() => setSelectedNews(null)}
                className="absolute top-4 right-4 rounded-full bg-black/35 p-2 text-white backdrop-blur-xs hover:bg-black/55"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="absolute right-6 bottom-5 left-6 text-white">
                <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold backdrop-blur-xs">
                  {NEWS_META[selectedNews.category].label}
                </span>
                <h3 className="mt-2 text-xl font-bold leading-snug">
                  {selectedNews.title}
                </h3>
                <p className="mt-1 text-xs text-white/90">
                  พื้นที่: {selectedNews.district} •{' '}
                  {formatThaiDate(selectedNews.publishedAt)}
                </p>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {selectedNews.content}
              </p>

              <div className="mt-6 flex items-center justify-between gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <div className="min-w-0 flex-1 leading-relaxed">
                  เผยแพร่โดย:{' '}
                  <strong className="text-slate-700">
                    {selectedNews.author?.fullName || 'เครือข่ายเติมเต็ม'}
                  </strong>
                  {selectedNews.author?.organization &&
                    ` (${selectedNews.author.organization})`}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNews(null)}
                  className="ml-auto shrink-0 rounded-full bg-teal-600 px-5 py-2 font-semibold text-white hover:bg-teal-700"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
