export function TermTemLogo({
  variant = 'icon',
  className = '',
}: {
  variant?: 'icon' | 'card' | 'inline';
  className?: string;
}) {
  const flowerSvg = (sizeClass: string) => (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={sizeClass}
      fill="none"
    >
      {/* 8 multicolored petals matching official TermTem brand motif */}
      <ellipse cx="50" cy="18" rx="9" ry="15" fill="#49C5E7" />
      <ellipse
        cx="72.6"
        cy="27.4"
        rx="9"
        ry="15"
        transform="rotate(45 72.6 27.4)"
        fill="#3CA4EE"
      />
      <ellipse
        cx="82"
        cy="50"
        rx="9"
        ry="15"
        transform="rotate(90 82 50)"
        fill="#8BDB00"
      />
      <ellipse
        cx="72.6"
        cy="72.6"
        rx="9"
        ry="15"
        transform="rotate(135 72.6 72.6)"
        fill="#00CA17"
      />
      <ellipse cx="50" cy="82" rx="9" ry="15" fill="#006264" />
      <ellipse
        cx="27.4"
        cy="72.6"
        rx="9"
        ry="15"
        transform="rotate(45 27.4 72.6)"
        fill="#FF1187"
      />
      <ellipse
        cx="18"
        cy="50"
        rx="9"
        ry="15"
        transform="rotate(90 18 50)"
        fill="#FF5400"
      />
      <ellipse
        cx="27.4"
        cy="27.4"
        rx="9"
        ry="15"
        transform="rotate(135 27.4 27.4)"
        fill="#FFC700"
      />
      {/* Smiling child center circle */}
      <circle cx="50" cy="50" r="20" fill="#FFFFFF" stroke="#231F20" strokeWidth="2.4" />
      <circle cx="43.5" cy="46.5" r="2.2" fill="#231F20" />
      <circle cx="56.5" cy="46.5" r="2.2" fill="#231F20" />
      <path
        d="M42.5 54.5C44.8 58.2 55.2 58.2 57.5 54.5"
        stroke="#231F20"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );

  if (variant === 'card') {
    return (
      <div
        className={`inline-flex h-36 w-36 flex-col items-center justify-center rounded-3xl bg-white p-4 shadow-sm ${className}`}
      >
        {flowerSvg('h-18 w-18')}
        <div className="mt-1.5 text-center leading-none">
          <div className="text-[11px] font-bold tracking-[0.18em] text-[#E26A00]">
            TERMTEM
          </div>
          <div className="mt-0.5 text-base font-bold tracking-wide text-[#E26A00]">
            เติมเต็ม
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <div className={`inline-flex items-center gap-2.5 ${className}`}>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 shadow-xs ring-1 ring-[#3BAB80]/20">
          {flowerSvg('h-8 w-8')}
        </div>
        <div className="leading-tight">
          <div className="text-lg font-bold tracking-tight text-[#E26A00]">
            เติมเต็ม
          </div>
          <div className="text-[11px] font-normal text-slate-500">
            TERMTEM Digital Social Network
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center justify-center rounded-xl bg-white p-1 shadow-xs ring-1 ring-[#3BAB80]/25 ${className}`}
    >
      {flowerSvg('h-8 w-8')}
    </div>
  );
}
