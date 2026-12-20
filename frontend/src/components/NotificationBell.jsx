import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  UserPlus,
  CheckCircle2,
  XCircle,
  CalendarClock,
  ClipboardCheck,
  Info,
  CheckCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const POLL_MS = 20000; // check for new notifications every 20 seconds

async function call(path, token, method = 'GET') {
  const res = await fetch(`/api/notifications${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

// icon + color per notification type
const TYPE_STYLE = {
  new_application: { icon: UserPlus, box: 'bg-signal/15 text-signal-dark' },
  status_approved: { icon: CheckCircle2, box: 'bg-sage-light text-sage' },
  status_rejected: { icon: XCircle, box: 'bg-rust-light text-rust' },
  status_update: { icon: Info, box: 'bg-ink-900/[0.06] text-ink-900/70' },
  interview_scheduled: { icon: CalendarClock, box: 'bg-signal/15 text-signal-dark' },
  evaluation_submitted: { icon: ClipboardCheck, box: 'bg-sage-light text-sage' },
};

function timeAgo(value) {
  const diff = Math.max(0, Date.now() - new Date(value).getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// Where a notification leads when you click it.
// New notifications carry their own link (with the exact applicant); old ones may not,
// so we fall back to the right page for that type and role.
function targetFor(n, role) {
  if (n.link) return n.link;
  switch (n.type) {
    case 'new_application':
    case 'evaluation_submitted':
      return '/pipeline';
    case 'interview_scheduled':
      if (role === 'interviewer') return '/interviews';
      if (role === 'applicant') return '/my-interviews';
      return '/pipeline';
    case 'status_approved':
    case 'status_rejected':
    case 'status_update':
      return role === 'applicant' ? '/applications' : '/pipeline';
    default:
      return null;
  }
}

// small hint shown on each notification so it's clear where it will take you
const ACTION_LABEL = {
  new_application: 'View applicant',
  evaluation_submitted: 'View evaluation',
  interview_scheduled: 'View interview',
  status_approved: 'View application',
  status_rejected: 'View application',
  status_update: 'View application',
};

const EMPTY_TEXT = {
  applicant: 'You’ll be notified here when your application status changes.',
  hr_manager: 'You’ll be notified here when someone applies to a job.',
  hiring_manager: 'You’ll be notified here when someone applies to a job.',
  interviewer: 'You’ll be notified here when an interview is scheduled.',
};

export default function NotificationBell() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const wrapRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [removing, setRemoving] = useState(null); // id of the item that is sliding out
  const [confirmClear, setConfirmClear] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const data = await call('', token);
      setItems(data.notifications || []);
      setUnread(data.unread_count || 0);
    } catch {
      /* ignore network hiccups, we'll retry on the next poll */
    } finally {
      setLoaded(true);
    }
  }, [token]);

  // initial load + polling + refresh when the tab regains focus
  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  // close on outside click / Escape
  useEffect(() => {
    if (!open) return;
    function onDown(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // forget the "click again to confirm" state when the panel closes
  useEffect(() => {
    if (!open) setConfirmClear(false);
  }, [open]);

  function toggle() {
    setOpen((o) => {
      if (!o) load(); // fresh data every time it opens
      return !o;
    });
  }

  async function openItem(n) {
    if (!n.is_read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnread((c) => Math.max(0, c - 1));
      call(`/${n.id}/read`, token, 'PATCH').catch(() => {});
    }
    setOpen(false);

    const target = targetFor(n, user?.role);
    if (!target) return;

    // Already looking at this exact applicant? Re-open it instead of doing nothing:
    // drop the ?app= part first, then go to the full link a moment later.
    const here = location.pathname + location.search;
    if (target === here && target.includes('app=')) {
      const u = new URL(target, window.location.origin);
      u.searchParams.delete('app');
      navigate(u.pathname + u.search, { replace: true });
      setTimeout(() => navigate(target), 30);
    } else {
      navigate(target);
    }
  }

  async function markAll() {
    setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    setUnread(0);
    call('/read-all', token, 'PATCH').catch(() => {});
  }

  // delete one notification (slides out, then is removed)
  function removeItem(e, n) {
    e.stopPropagation();
    setRemoving(n.id);
    call(`/${n.id}`, token, 'DELETE').catch(() => load()); // if it fails, reload the real list
    setTimeout(() => {
      setItems((prev) => prev.filter((x) => x.id !== n.id));
      if (!n.is_read) setUnread((c) => Math.max(0, c - 1));
      setRemoving(null);
    }, 220);
  }

  // delete everything: first click asks to confirm, second click deletes
  function clearAll() {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    setConfirmClear(false);
    setItems([]);
    setUnread(0);
    call('', token, 'DELETE').catch(() => load());
  }

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={toggle}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        className="topbar-chip relative flex h-10 w-10 items-center justify-center rounded-full text-ink-900/70 hover:text-ink-950"
      >
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rust px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[#101010]">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[calc(100vw-5rem)] max-w-sm overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-xl sm:w-96">
          {/* header */}
          <div className="flex items-center justify-between border-b border-ink-900/[0.07] px-4 py-3">
            <h4 className="font-display text-sm font-semibold text-ink-950">
              Notifications
              {unread > 0 && (
                <span className="ml-2 rounded-full bg-rust-light px-2 py-0.5 text-[11px] font-bold text-rust">
                  {unread} new
                </span>
              )}
            </h4>
            <button
              type="button"
              onClick={markAll}
              disabled={unread === 0}
              className="flex items-center gap-1 text-xs font-semibold text-signal-dark transition hover:underline disabled:cursor-not-allowed disabled:text-ink-900/30 disabled:no-underline"
            >
              <CheckCheck size={13} />
              Mark all as read
            </button>
          </div>

          {/* list */}
          <div className="max-h-[70vh] overflow-y-auto sm:max-h-[26rem]">
            {!loaded ? (
              <p className="px-4 py-10 text-center text-sm text-ink-900/40">Loading…</p>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-12 text-center">
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ink-900/5 text-ink-900/30">
                  <Bell size={22} />
                </span>
                <p className="text-sm font-semibold text-ink-900/60">No notifications yet</p>
                <p className="mt-1 text-xs text-ink-900/40">{EMPTY_TEXT[user?.role] || ''}</p>
              </div>
            ) : (
              <ul className="divide-y divide-ink-900/[0.06]">
                {items.map((n) => {
                  const style = TYPE_STYLE[n.type] || TYPE_STYLE.status_update;
                  const Icon = style.icon;
                  return (
                    <li
                      key={n.id}
                      className={`group relative overflow-hidden transition-all duration-200 ease-out ${
                        removing === n.id ? 'max-h-0 translate-x-6 opacity-0' : 'max-h-44 opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openItem(n)}
                        className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-paper ${
                          n.is_read ? '' : 'bg-signal/[0.06]'
                        }`}
                      >
                        <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.box}`}>
                          <Icon size={17} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span
                              className={`text-sm text-ink-950 ${n.is_read ? 'font-medium' : 'font-bold'}`}
                            >
                              {n.title}
                            </span>
                            {!n.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-signal" />}
                          </span>
                          {n.message && (
                            <span className="mt-0.5 block text-xs leading-relaxed text-ink-900/60">{n.message}</span>
                          )}
                          <span className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-ink-900/35">
                            {timeAgo(n.created_at)}
                            {targetFor(n, user?.role) && ACTION_LABEL[n.type] && (
                              <>
                                <span>·</span>
                                <span className="font-semibold text-signal-dark">{ACTION_LABEL[n.type]} →</span>
                              </>
                            )}
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => removeItem(e, n)}
                        title="Delete notification"
                        aria-label="Delete notification"
                        className="absolute bottom-2.5 right-3 flex h-7 w-7 items-center justify-center rounded-lg text-ink-900/40 opacity-0 transition hover:bg-rust-light hover:text-rust focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* footer: clear all */}
          {loaded && items.length > 0 && (
            <div className="border-t border-ink-900/[0.07] px-4 py-2.5">
              <button
                type="button"
                onClick={clearAll}
                className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  confirmClear ? 'bg-rust text-white' : 'text-ink-900/50 hover:bg-rust-light hover:text-rust'
                }`}
              >
                <Trash2 size={13} />
                {confirmClear ? 'Click again to delete all' : 'Clear all notifications'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}