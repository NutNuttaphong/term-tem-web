export interface RadarScores {
  education: number;
  social: number;
  livelihood: number;
  health: number;
}

export interface Point {
  x: number;
  y: number;
}

export function computeRadarPoints(
  scores: RadarScores,
  cx: number,
  cy: number,
  radius: number,
): Point[] {
  const clamp = (v: number) => Math.max(0, Math.min(100, v)) / 100;
  return [
    { x: cx, y: cy - radius * clamp(scores.education) }, // Top: Education
    { x: cx + radius * clamp(scores.social), y: cy }, // Right: Social
    { x: cx, y: cy + radius * clamp(scores.livelihood) }, // Bottom: Livelihood
    { x: cx - radius * clamp(scores.health), y: cy }, // Left: Health
  ];
}

function toPolygonAttr(points: Point[]): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

export function FourDimensionRadar({
  current,
  previous,
  currentLabel = 'ผลประเมินล่าสุด',
  previousLabel = 'ครั้งก่อนหน้า',
}: {
  current: RadarScores;
  previous?: RadarScores | null;
  currentLabel?: string;
  previousLabel?: string;
}) {
  const cx = 170;
  const cy = 130;
  const radius = 78;
  const rings = [25, 50, 75, 100];

  const currentPts = computeRadarPoints(current, cx, cy, radius);
  const previousPts = previous
    ? computeRadarPoints(previous, cx, cy, radius)
    : null;

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 340 265"
        role="img"
        aria-label="กราฟเรดาร์คุณภาพชีวิต 4 มิติ"
        className="w-full max-w-[340px] overflow-visible"
      >
        {/* Reference concentric rings */}
        {rings.map((pct) => {
          const pts = computeRadarPoints(
            { education: pct, social: pct, livelihood: pct, health: pct },
            cx,
            cy,
            radius,
          );
          return (
            <polygon
              key={pct}
              points={toPolygonAttr(pts)}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="1"
            />
          );
        })}

        {/* Cross axes */}
        <line
          x1={cx}
          y1={cy - radius}
          x2={cx}
          y2={cy + radius}
          stroke="#cbd5e1"
          strokeWidth="1"
        />
        <line
          x1={cx - radius}
          y1={cy}
          x2={cx + radius}
          y2={cy}
          stroke="#cbd5e1"
          strokeWidth="1"
        />

        {/* Previous assessment comparison polygon */}
        {previousPts && (
          <polygon
            points={toPolygonAttr(previousPts)}
            fill="rgba(226, 106, 0, 0.14)"
            stroke="#E26A00"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
        )}

        {/* Current assessment polygon */}
        <polygon
          points={toPolygonAttr(currentPts)}
          fill="rgba(59, 171, 128, 0.22)"
          stroke="#29977B"
          strokeWidth="2.5"
        />

        {/* Vertex dots */}
        {currentPts.map((pt, idx) => (
          <circle
            key={idx}
            cx={pt.x}
            cy={pt.y}
            r="4"
            fill="#008D59"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        ))}

        {/* Axis labels */}
        <text
          x={cx}
          y={22}
          textAnchor="middle"
          className="fill-slate-700 text-[11px] font-semibold"
        >
          การเรียนรู้ ({current.education})
        </text>
        <text
          x={cx + radius + 10}
          y={cy + 4}
          textAnchor="start"
          className="fill-slate-700 text-[11px] font-semibold"
        >
          สังคม ({current.social})
        </text>
        <text
          x={cx}
          y={cy + radius + 24}
          textAnchor="middle"
          className="fill-slate-700 text-[11px] font-semibold"
        >
          อาชีพ/ความเป็นอยู่ ({current.livelihood})
        </text>
        <text
          x={cx - radius - 10}
          y={cy + 4}
          textAnchor="end"
          className="fill-slate-700 text-[11px] font-semibold"
        >
          สุขภาพ ({current.health})
        </text>
      </svg>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#29977B]" />
          {currentLabel}
        </span>
        {previousPts && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-[#E26A00] bg-[#E26A00]/20" />
            {previousLabel}
          </span>
        )}
      </div>
    </div>
  );
}
