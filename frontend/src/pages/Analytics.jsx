import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  LineElement,
  PointElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import {
  BarChart3,
  Download,
  BriefcaseBusiness,
  Radio,
  Users,
  BadgeCheck,
  Timer,
  ShieldAlert,
  ArrowUpRight,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, LineElement, PointElement, Filler, Tooltip, Legend);

// Match the app fonts / colors in every chart (dark theme)
ChartJS.defaults.font.family = "'Inter', sans-serif";
ChartJS.defaults.font.size = 12;
ChartJS.defaults.color = 'rgba(255, 255, 255, 0.6)';

const SIGNAL = '#FF7A1A';
const SURFACE = '#141414';

const STAGE_ORDER = ['applied', 'screened', 'shortlisted', 'interviewed', 'hired', 'rejected'];

const STATUS_COLORS = {
  applied: '#F4F4F4',
  screened: '#FF7A1A',
  shortlisted: '#FFB27A',
  interviewed: '#8A8A8A',
  hired: '#34B27B',
  rejected: '#F2555A',
};

// Shared dark tooltip
const tooltip = {
  backgroundColor: '#262626',
  borderColor: 'rgba(255,255,255,0.12)',
  borderWidth: 1,
  titleColor: '#fff',
  bodyColor: 'rgba(255,255,255,0.85)',
  padding: 12,
  cornerRadius: 10,
  displayColors: false,
  titleFont: { weight: '600', size: 13 },
};

function formatMonth(ym) {
  const [y, m] = String(ym).split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

/* ---------- small building blocks ---------- */

function StatCard({ label, value, unit, icon: Icon, tone = 'ink', hint, to }) {
  const tones = {
    ink: 'bg-ink-900 text-signal',
    signal: 'bg-signal/15 text-signal-dark',
    sage: 'bg-sage-light text-sage',
    rust: 'bg-rust-light text-rust',
  };

  const body = (
    <>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-900/45">{label}</p>
        <p className="mt-1 flex items-baseline gap-1.5 font-display text-3xl font-bold leading-none text-ink-950">
          {value}
          {unit && <span className="text-sm font-medium text-ink-900/40">{unit}</span>}
        </p>
        {hint && <p className="mt-1.5 text-xs text-ink-900/40">{hint}</p>}
      </div>
    </>
  );

  const base = 'card flex items-start gap-4 p-5';

  // Static card (nothing to open)
  if (!to) return <div className={base}>{body}</div>;

  // Clickable card
  return (
    <Link to={to} className={`${base} card-hover group`}>
      {body}
      <ArrowUpRight
        size={18}
        className="shrink-0 text-ink-900/20 transition group-hover:text-signal-dark"
        aria-hidden="true"
      />
    </Link>
  );
}

function ChartCard({ title, subtitle, className = '', children }) {
  return (
    <section className={`card p-6 ${className}`}>
      <div className="mb-5">
        <h2 className="font-display text-base font-semibold text-ink-950">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-ink-900/45">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function EmptyChart({ children }) {
  return (
    <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-ink-900/15 text-center">
      <BarChart3 size={22} className="mb-2 text-ink-900/25" />
      <p className="text-sm text-ink-900/45">{children}</p>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse">
      <div className="mb-8 h-12 w-72 rounded-xl bg-ink-900/[0.06]" />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-[102px] rounded-2xl bg-ink-900/[0.05]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-80 rounded-2xl bg-ink-900/[0.05]" />
        <div className="h-80 rounded-2xl bg-ink-900/[0.05]" />
      </div>
    </div>
  );
}

/* ---------- page ---------- */

export default function Analytics() {
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    api
      .dashboardSummary(token)
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  async function exportCsv() {
    setExporting(true);
    try {
      await api.exportPipeline(token);
    } catch (e) {
      setError(e.message);
    } finally {
      setExporting(false);
    }
  }

  if (error && !data) {
    return <p className="rounded-xl bg-rust-light px-4 py-3 text-sm text-rust">Couldn’t load analytics. {error}</p>;
  }
  if (!data) return <Skeleton />;

  const { totals, byStatus, byJob, trend = [], avgTimeToHire, autoRejected } = data;

  /* ----- stage donut ----- */
  const stages = [...byStatus].sort((a, b) => STAGE_ORDER.indexOf(a.status) - STAGE_ORDER.indexOf(b.status));
  const stageTotal = stages.reduce((sum, s) => sum + s.count, 0);

  const statusChart = {
    labels: stages.map((s) => s.status),
    datasets: [
      {
        data: stages.map((s) => s.count),
        backgroundColor: stages.map((s) => STATUS_COLORS[s.status] || '#999'),
        borderColor: SURFACE,
        borderWidth: 3,
        hoverOffset: 6,
      },
    ],
  };

  /* ----- applicants per posting (horizontal bars) ----- */
  const topCount = Math.max(0, ...byJob.map((j) => j.applicant_count));
  const jobChart = {
    labels: byJob.map((j) => j.title),
    datasets: [
      {
        label: 'Applicants',
        data: byJob.map((j) => j.applicant_count),
        backgroundColor: byJob.map((j) =>
          j.applicant_count === topCount && topCount > 0 ? SIGNAL : 'rgba(255,255,255,0.78)'
        ),
        borderRadius: 8,
        borderSkipped: false,
        maxBarThickness: 26,
      },
    ],
  };
  const jobChartHeight = Math.max(240, byJob.length * 52 + 48);

  /* ----- trend (area line) ----- */
  const trendChart = {
    labels: trend.map((t) => formatMonth(t.month)),
    datasets: [
      {
        label: 'Applications received',
        data: trend.map((t) => t.count),
        borderColor: SIGNAL,
        borderWidth: 3,
        tension: 0.35,
        fill: true,
        backgroundColor: (ctx) => {
          const { chart } = ctx;
          const area = chart.chartArea;
          if (!area) return 'rgba(255,122,26,0.15)';
          const g = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
          g.addColorStop(0, 'rgba(255,122,26,0.35)');
          g.addColorStop(1, 'rgba(255,122,26,0)');
          return g;
        },
        pointBackgroundColor: SURFACE,
        pointBorderColor: SIGNAL,
        pointBorderWidth: 3,
        pointRadius: 5,
        pointHoverRadius: 7,
      },
    ],
  };

  const gridColor = 'rgba(255, 255, 255, 0.08)';

  return (
    <div className="animate-fade-up">
      {/* HEADER */}
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-900 text-signal">
            <BarChart3 size={20} />
          </div>
          <div>
            <h1 className="page-title">Reports &amp; analytics</h1>
            <p className="page-subtitle max-w-xl">
              Applicant volume, screening outcomes, and hiring progress at a glance.
            </p>
          </div>
        </div>

        <button className="btn-ghost text-sm" onClick={exportCsv} disabled={exporting}>
          <Download size={15} />
          {exporting ? 'Exporting…' : 'Export full pipeline (CSV)'}
        </button>
      </header>

      {error && <p className="mb-4 rounded-xl bg-rust-light px-4 py-3 text-sm text-rust">{error}</p>}

      {/* STAT CARDS */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Job postings" value={totals.total_jobs} icon={BriefcaseBusiness} tone="ink" to="/jobs" hint="View all postings" />
        <StatCard label="Open postings" value={totals.open_jobs} icon={Radio} tone="signal" to="/jobs" hint="Accepting applications" />
        <StatCard label="Total applications" value={totals.total_applications} icon={Users} tone="ink" to="/pipeline" hint="Open the pipeline" />
        <StatCard label="Hired" value={totals.total_hired} icon={BadgeCheck} tone="sage" to="/pipeline?status=hired" hint="See who was hired" />
        <StatCard
          label="Avg. time to hire"
          value={avgTimeToHire ?? '—'}
          unit={avgTimeToHire !== null && avgTimeToHire !== undefined ? 'days' : undefined}
          icon={Timer}
          tone="signal"
          hint="From application to hire"
        />
        <StatCard
          label="Auto-flagged"
          value={autoRejected ?? 0}
          icon={ShieldAlert}
          tone="rust"
          hint="Missing a must-have"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* APPLICATIONS BY STAGE */}
        <ChartCard title="Applications by stage" subtitle="Where every applicant currently stands">
          {stageTotal === 0 ? (
            <EmptyChart>No applications yet.</EmptyChart>
          ) : (
            <div className="flex flex-col items-center gap-6 sm:flex-row">
              <div className="relative h-56 w-56 shrink-0">
                <Doughnut
                  data={statusChart}
                  options={{
                    maintainAspectRatio: false,
                    cutout: '72%',
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        ...tooltip,
                        callbacks: {
                          title: (items) => String(items[0].label).replace(/^./, (c) => c.toUpperCase()),
                          label: (item) => {
                            const pct = Math.round((item.parsed / stageTotal) * 100);
                            return `${item.parsed} applicant${item.parsed === 1 ? '' : 's'} (${pct}%)`;
                          },
                        },
                      },
                    },
                  }}
                />
                {/* total in the middle */}
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-4xl font-bold leading-none text-ink-950">{stageTotal}</span>
                  <span className="mt-1 text-xs font-medium text-ink-900/45">applications</span>
                </div>
              </div>

              {/* legend with counts */}
              <ul className="w-full min-w-0 flex-1 space-y-3">
                {stages.map((s) => {
                  const pct = Math.round((s.count / stageTotal) * 100);
                  return (
                    <li key={s.status}>
                      <Link
                        to={`/pipeline?status=${s.status}`}
                        title={`View ${s.status} applicants`}
                        className="-mx-2 block rounded-lg px-2 py-1.5 transition hover:bg-paper"
                      >
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="flex items-center gap-2 font-medium capitalize text-ink-950">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLORS[s.status] || '#999' }} />
                            {s.status}
                          </span>
                          <span className="font-mono text-xs text-ink-900/50">
                            <span className="font-semibold text-ink-950">{s.count}</span> · {pct}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-900/[0.06]">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, background: STATUS_COLORS[s.status] || '#999' }}
                          />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </ChartCard>

        {/* APPLICANTS PER POSTING */}
        <ChartCard title="Applicants per posting" subtitle="Most popular posting is highlighted">
          {byJob.length === 0 ? (
            <EmptyChart>No job postings yet.</EmptyChart>
          ) : (
            <div style={{ height: jobChartHeight }}>
              <Bar
                data={jobChart}
                options={{
                  indexAxis: 'y',
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      ...tooltip,
                      callbacks: {
                        label: (item) => `${item.parsed.x} applicant${item.parsed.x === 1 ? '' : 's'}`,
                      },
                    },
                  },
                  scales: {
                    x: {
                      beginAtZero: true,
                      ticks: { precision: 0 },
                      grid: { color: gridColor },
                      border: { display: false },
                    },
                    y: { grid: { display: false }, border: { display: false } },
                  },
                }}
              />
            </div>
          )}
        </ChartCard>

        {/* TREND */}
        <ChartCard
          title="Applications received"
          subtitle="Last 6 months"
          className="lg:col-span-2"
        >
          {trend.length === 0 ? (
            <EmptyChart>Not enough data yet.</EmptyChart>
          ) : (
            <div className="h-64">
              <Line
                data={trendChart}
                options={{
                  maintainAspectRatio: false,
                  interaction: { intersect: false, mode: 'index' },
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      ...tooltip,
                      callbacks: {
                        label: (item) => `${item.parsed.y} application${item.parsed.y === 1 ? '' : 's'}`,
                      },
                    },
                  },
                  scales: {
                    y: {
                      beginAtZero: true,
                      ticks: { precision: 0 },
                      grid: { color: gridColor },
                      border: { display: false },
                    },
                    x: { grid: { display: false }, border: { display: false } },
                  },
                }}
              />
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  );
}