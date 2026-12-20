import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CalendarPlus, CheckCircle2, Lightbulb } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/Badge';
import { untilLabel } from '../lib/time';

const TIPS = [
  'Read the job posting again and match each requirement to an example from your experience.',
  'Test your internet, camera and microphone if the interview is online.',
  'Prepare two or three questions to ask the interviewer.',
  'Arrive or log in 10 minutes early and keep a copy of your resume handy.',
];

function icsEscape(text) {
  return String(text || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function icsStamp(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

// Builds a .ics file in the browser so the interview can be added to any calendar app.
function downloadCalendarFile(app) {
  const start = new Date(app.interview_datetime);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JobPortal//Interview//EN',
    'BEGIN:VEVENT',
    `UID:interview-${app.id}@jobportal`,
    `DTSTAMP:${icsStamp(new Date())}`,
    `DTSTART:${icsStamp(start)}`,
    `DTEND:${icsStamp(end)}`,
    `SUMMARY:${icsEscape(`Interview: ${app.job_title}`)}`,
    `DESCRIPTION:${icsEscape(app.interview_notes || 'Interview scheduled through JobPortal.')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Interview in 1 hour',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `interview-${app.job_title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function InterviewCard({ app, past }) {
  const d = new Date(app.interview_datetime);
  return (
    <div className={`card flex overflow-hidden ${past ? 'opacity-70' : ''}`}>
      <div className={`w-1.5 shrink-0 ${past ? 'bg-ink-900/25' : 'bg-signal'}`} />
      <div className="flex flex-1 flex-wrap items-start gap-4 p-5">
        <div
          className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl ${past ? 'bg-ink-900/10 text-ink-900' : 'bg-signal'}`}
          style={past ? undefined : { color: '#0a0a0a' }}
        >
          <span className="text-[10px] font-bold uppercase leading-none">{d.toLocaleDateString(undefined, { month: 'short' })}</span>
          <span className="font-display text-2xl font-bold leading-tight">{d.getDate()}</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-semibold text-ink-950">{app.job_title}</h2>
            <Badge value={app.status} />
          </div>
          <p className="flex items-center gap-2 text-sm text-ink-900/65">
            <CalendarClock size={14} className="text-ink-900/35" />
            {d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} at{' '}
            {d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
            {!past && <span className="font-semibold text-signal-dark">&middot; {untilLabel(app.interview_datetime)}</span>}
          </p>

          {app.interview_notes && (
            <div className="mt-3 rounded-lg bg-ink-900/[0.04] px-3 py-2.5">
              <p className="mb-0.5 text-[11px] font-bold uppercase tracking-wide text-ink-900/40">Notes from the hiring team</p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-900/80">{app.interview_notes}</p>
            </div>
          )}

          {!past && (
            <button type="button" className="btn-ghost mt-3 text-xs" onClick={() => downloadCalendarFile(app)}>
              <CalendarPlus size={14} /> Add to calendar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MyInterviews() {
  const { token } = useAuth();
  const [apps, setApps] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .myApplications(token)
      .then(({ applications }) => setApps(applications))
      .catch((err) => {
        setError(err.message);
        setApps([]);
      });
  }, [token]);

  const { upcoming, past } = useMemo(() => {
    const withDate = (apps || []).filter((a) => a.interview_datetime);
    const cutoff = Date.now() - 60 * 60 * 1000; // still "upcoming" for an hour after the start time
    return {
      upcoming: withDate
        .filter((a) => new Date(a.interview_datetime).getTime() >= cutoff)
        .sort((x, y) => new Date(x.interview_datetime) - new Date(y.interview_datetime)),
      past: withDate
        .filter((a) => new Date(a.interview_datetime).getTime() < cutoff)
        .sort((x, y) => new Date(y.interview_datetime) - new Date(x.interview_datetime)),
    };
  }, [apps]);

  if (apps === null) return <p className="text-sm text-ink-900/50">Loading your interviews&hellip;</p>;

  return (
    <div className="animate-fade-up">
      <header className="mb-6 flex items-start gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-900 text-signal">
          <CalendarClock size={20} />
        </div>
        <div>
          <h1 className="page-title">My interviews</h1>
          <p className="page-subtitle">Your schedule, notes from the hiring team and how to prepare.</p>
        </div>
      </header>

      {error && <p className="mb-4 rounded-lg bg-rust-light px-3 py-2 text-sm text-rust">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section>
            <h2 className="mb-3 font-display text-base font-semibold text-ink-950">Upcoming</h2>
            {upcoming.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-ink-900/15 px-6 py-12 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ink-900/5 text-ink-900/30">
                  <CalendarClock size={22} />
                </div>
                <p className="text-sm font-semibold text-ink-900/60">No upcoming interviews</p>
                <p className="mt-1 text-xs text-ink-900/35">We&rsquo;ll notify you when the hiring team schedules one.</p>
                <Link to="/applications" className="btn-ghost mt-4 text-sm">
                  View my applications
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {upcoming.map((a) => (
                  <InterviewCard key={a.id} app={a} past={false} />
                ))}
              </div>
            )}
          </section>

          {past.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-base font-semibold text-ink-950">Past</h2>
              <div className="space-y-3">
                {past.map((a) => (
                  <InterviewCard key={a.id} app={a} past />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside>
          <section className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-ink-950">
              <Lightbulb size={16} className="text-signal" />
              Interview tips
            </h2>
            <ul className="space-y-3">
              {TIPS.map((tip) => (
                <li key={tip} className="flex items-start gap-2 text-sm text-ink-900/70">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-sage" />
                  {tip}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}