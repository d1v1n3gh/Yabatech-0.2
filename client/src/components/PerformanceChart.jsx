import { formatDate } from '../utils.js';

// Lightweight SVG line chart (no chart library needed). `results` must be oldest -> newest.
export default function PerformanceChart({ results }) {
  const data = results.slice(-30); // last 30 tests
  const W = 640;
  const H = 260;
  const pad = { top: 16, right: 16, bottom: 34, left: 40 };
  const iw = W - pad.left - pad.right;
  const ih = H - pad.top - pad.bottom;

  const x = (i) => pad.left + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v) => pad.top + ih - (v / 100) * ih;

  const points = data.map((r, i) => `${x(i)},${y(r.percentage)}`).join(' ');
  const area = data.length > 1 ? `${x(0)},${y(0)} ${points} ${x(data.length - 1)},${y(0)}` : '';

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Chart of your test scores over time">
      {[0, 25, 50, 75, 100].map((t) => (
        <g key={t}>
          <line
            x1={pad.left}
            x2={W - pad.right}
            y1={y(t)}
            y2={y(t)}
            stroke={t === 50 ? '#f59e0b' : '#e2e8f0'}
            strokeDasharray={t === 50 ? '6 4' : undefined}
          />
          <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#64748b">
            {t}%
          </text>
        </g>
      ))}
      <text x={W - pad.right} y={y(50) - 5} textAnchor="end" fontSize="10" fill="#b45309">
        pass mark
      </text>

      {area && <polygon points={area} fill="#15804d" opacity="0.1" />}
      {data.length > 1 && <polyline points={points} fill="none" stroke="#126640" strokeWidth="3" strokeLinejoin="round" />}

      {data.map((r, i) => (
        <circle key={r._id} cx={x(i)} cy={y(r.percentage)} r="5" fill={r.passed ? '#126640' : '#dc2626'} stroke="#fff" strokeWidth="2">
          <title>{`${r.courseCode} · ${r.percentage}% · ${formatDate(r.date)}`}</title>
        </circle>
      ))}

      {data.length > 0 && (
        <>
          <text x={x(0)} y={H - 10} textAnchor={data.length === 1 ? 'middle' : 'start'} fontSize="11" fill="#64748b">
            {formatDate(data[0].date)}
          </text>
          {data.length > 1 && (
            <text x={x(data.length - 1)} y={H - 10} textAnchor="end" fontSize="11" fill="#64748b">
              {formatDate(data[data.length - 1].date)}
            </text>
          )}
        </>
      )}
    </svg>
  );
}
