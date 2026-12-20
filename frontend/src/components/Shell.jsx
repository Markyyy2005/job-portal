import { NavLink, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

import {
  LayoutDashboard,
  BriefcaseBusiness,
  GitBranch,
  BarChart3,
  CalendarDays,
  CalendarClock,
  Bookmark,
  UserCircle,
  FileText,
  LogOut,
  ChevronRight,
  Menu,
  X,
  Camera,
  Eye,
  Maximize2,
  Settings as SettingsIcon,
  Users,
  ClipboardCheck,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';

import { useEffect, useRef, useState } from 'react';
import NotificationBell from './NotificationBell';
import Avatar from './Avatar';
import { untilLabel } from '../lib/time';
import { ratingOf } from '../lib/rating';

const NAV = {
  hr_manager: [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/jobs', label: 'Job Postings', icon: BriefcaseBusiness },
    { to: '/pipeline', label: 'Applicant Pipeline', icon: GitBranch, badgeKey: 'newApps' },
    { to: '/analytics', label: 'Reports & Analytics', icon: BarChart3 },
    { to: '/my-profile', label: 'My Profile', icon: UserCircle, section: 'Account' },
  ],

  hiring_manager: [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/jobs', label: 'Job Postings', icon: BriefcaseBusiness },
    { to: '/pipeline', label: 'Shortlist Review', icon: GitBranch, badgeKey: 'newApps' },
    { to: '/analytics', label: 'Reports & Analytics', icon: BarChart3 },
    { to: '/my-profile', label: 'My Profile', icon: UserCircle, section: 'Account' },
  ],

  interviewer: [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/interviews', label: 'My Interviews', icon: CalendarDays, badgeKey: 'pending' },
    { to: '/pipeline', label: 'Candidates', icon: Users },
    { to: '/my-profile', label: 'My Profile', icon: UserCircle, section: 'Account' },
  ],

  applicant: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/browse', label: 'Browse Jobs', icon: BriefcaseBusiness },
    { to: '/saved', label: 'Saved Jobs', icon: Bookmark },
    { to: '/applications', label: 'My Applications', icon: FileText },
    { to: '/my-interviews', label: 'My Interviews', icon: CalendarClock },
    { to: '/profile', label: 'My Profile', icon: UserCircle, section: 'Account' },
  ],
};

const ROLE_LABEL = {
  hr_manager: 'HR Manager',
  hiring_manager: 'Hiring Manager',
  interviewer: 'Interviewer',
  applicant: 'Applicant',
};

// Short line under the greeting in the top bar, different for each role.
const ROLE_TAGLINE = {
  hr_manager: 'Your recruitment workspace',
  hiring_manager: 'Shortlists and hiring decisions',
  interviewer: 'Your interviews and ratings',
  applicant: 'Your job search',
};

const PROFILE_PATH = {
  applicant: '/profile',
  hr_manager: '/my-profile',
  hiring_manager: '/my-profile',
  interviewer: '/my-profile',
};

function AvatarImage({ user, size = 36 }) {
  return <Avatar name={user.full_name} src={user.avatar_path} size={size} className="shadow-lg ring-2 ring-signal/60" />;
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

// Live numbers for the sidebar (badges + "Up next" card). Refreshes every minute and on every page change.
function useSidebarStats(user, token) {
  const { pathname } = useLocation();
  const [stats, setStats] = useState({ pending: 0, today: 0, next: null, newApps: 0, total: 0, rated: 0 });

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        if (user.role === 'interviewer') {
          const { interviews = [] } = await api.interviews(token);
          const now = Date.now();
          const open = interviews.filter((iv) => ratingOf(iv) === null);
          const pending = open.filter((iv) => new Date(iv.interview_datetime).getTime() < now).length;
          const upcoming = open
            .filter((iv) => new Date(iv.interview_datetime).getTime() >= now)
            .sort((a, b) => new Date(a.interview_datetime) - new Date(b.interview_datetime));
          const todayStr = new Date().toDateString();
          const today = upcoming.filter((iv) => new Date(iv.interview_datetime).toDateString() === todayStr).length;
          if (alive) setStats((x) => ({ ...x, pending, today, next: upcoming[0] || null, total: interviews.length, rated: interviews.length - open.length }));
        } else if (user.role === 'hr_manager' || user.role === 'hiring_manager') {
          const d = await api.dashboardSummary(token);
          const newApps = d.byStatus?.find((x) => x.status === 'applied')?.count || 0;
          if (alive) setStats((x) => ({ ...x, newApps }));
        }
      } catch {
        /* sidebar extras are optional: ignore errors */
      }
    }

    load();
    const t = setInterval(load, 60000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [user.role, token, pathname]);

  return stats;
}

function NavBadge({ value, dot = false }) {
  if (!value) return null;
  if (dot) {
    return <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-signal ring-2 ring-[#0d0d0d]" />;
  }
  return (
    <span className="min-w-[20px] rounded-full bg-signal px-1.5 py-0.5 text-center text-[10px] font-bold leading-4 text-ink-950 shadow-[0_0_12px_rgba(255,122,26,0.5)]">
      {value > 99 ? '99+' : value}
    </span>
  );
}

// How many of your interviews you've already rated.
function ProgressCard({ rated, total }) {
  if (!total) return null;
  const pct = Math.round((rated / total) * 100);
  return (
    <div className="mb-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">Rating progress</p>
        <p className="font-mono text-[11px] font-bold text-white/70">
          {rated}/{total}
        </p>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-signal to-[#ffb26b] transition-[width] duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-2 text-[11px] text-white/40">
        {pct === 100 ? 'All interviews rated' : `${total - rated} left to rate`}
      </p>
    </div>
  );
}

// Small card above the user block: the next interview at a glance.
function UpNextCard({ stats, collapsed = false }) {
  const { next, today, pending } = stats;

  if (collapsed) {
    return (
      <Link
        to="/interviews"
        title={next ? `Up next: ${next.applicant_name} · ${untilLabel(next.interview_datetime)}` : 'No upcoming interviews'}
        className="mb-3 flex h-11 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] transition hover:border-signal/40"
      >
        {next ? (
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal opacity-60" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-signal" />
          </span>
        ) : (
          <ClipboardCheck size={17} className="text-sage" />
        )}
      </Link>
    );
  }

  if (!next) {
    return (
      <div className="mb-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
        <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">
          <ClipboardCheck size={13} className="text-sage" />
          All caught up
        </p>
        <p className="mt-1.5 text-xs text-white/45">
          {pending > 0 ? `${pending} interview${pending === 1 ? '' : 's'} waiting for your rating.` : 'No upcoming interviews.'}
        </p>
      </div>
    );
  }

  const when = new Date(next.interview_datetime);

  return (
    <Link
      to="/interviews"
      className="group mb-3 block rounded-xl border border-signal/25 p-3.5 transition hover:border-signal/50"
      style={{ background: 'linear-gradient(135deg, rgba(255,122,26,0.14) 0%, rgba(255,255,255,0.03) 70%)' }}
    >
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-signal">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-signal" />
          </span>
          Up next
        </p>
        <span className="text-[10px] font-semibold text-white/50">{untilLabel(next.interview_datetime)}</span>
      </div>

      <div className="mt-2.5 flex items-center gap-2.5">
        <Avatar name={next.applicant_name} src={next.applicant_avatar_path} size={32} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{next.applicant_name}</p>
          <p className="truncate text-[11px] text-white/45">{next.job_title}</p>
        </div>
        <ChevronRight size={15} className="text-white/25 transition group-hover:translate-x-0.5 group-hover:text-signal" />
      </div>

      <p className="mt-2.5 text-[11px] text-white/40">
        {when.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ·{' '}
        {when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        {today > 1 ? ` · ${today} today` : ''}
      </p>
    </Link>
  );
}

function BrandLockup({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <span className="absolute inset-0 rounded-xl bg-signal/40 blur-md" aria-hidden="true" />
        <div
          className={`relative flex items-center justify-center rounded-xl bg-signal font-display font-bold text-ink-950 shadow-lg ring-1 ring-white/20 ${
            compact ? 'h-9 w-9 text-sm' : 'h-11 w-11 text-base'
          }`}
        >
          JP
        </div>
      </div>
      <div className="text-left leading-tight">
        <p className={`font-display font-bold tracking-tight text-ink-950 ${compact ? 'text-base' : 'text-xl'}`}>
          Job<span className="text-signal">Portal</span>
        </p>
        {!compact && <p className="mt-0.5 text-xs font-medium tracking-wide text-ink-900/45">HR Recruitment &amp; Screening</p>}
      </div>
    </div>
  );
}

function UserMenu({ user, token, updateUser, navigate, align = 'left', direction = 'down', className = '', children }) {
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showPhoto, setShowPhoto] = useState(false);
  const inputRef = useRef(null);
  const wrapperRef = useRef(null);

  const avatarUrl = user.avatar_path ? `/${user.avatar_path}` : null;

  useEffect(() => {
    function handleOutsideClick(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const { user: updated } = await api.uploadAvatar(token, formData);
      updateUser(updated);
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className={`relative ${className}`} ref={wrapperRef}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="block w-full text-left">
        {children}
      </button>

      {open && (
        <div
          className={`absolute z-50 w-48 overflow-hidden rounded-xl border border-ink-900/10 bg-white py-1 shadow-xl ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'}`}
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setShowPhoto(true);
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-ink-900 hover:bg-paper"
          >
            <Maximize2 size={15} />
            See profile photo
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate(PROFILE_PATH[user.role] || '/profile');
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-ink-900 hover:bg-paper"
          >
            <Eye size={15} />
            See profile
          </button>

          <button
            type="button"
            disabled={uploading}
            onClick={() => {
              setOpen(false);
              inputRef.current?.click();
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-ink-900 hover:bg-paper disabled:opacity-50"
          >
            <Camera size={15} />
            {uploading ? 'Uploading…' : 'Change photo'}
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate('/settings');
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-ink-900 hover:bg-paper"
          >
            <SettingsIcon size={15} />
            Settings &amp; privacy
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />

      {showPhoto && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-950/70 p-6"
          onClick={() => setShowPhoto(false)}
        >
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowPhoto(false)}
              className="absolute -right-3 -top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink-950 shadow-lg"
            >
              <X size={16} />
            </button>

            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user.full_name}
                className="max-h-[80vh] max-w-[85vw] rounded-2xl object-contain shadow-2xl"
              />
            ) : (
              <div className="flex h-64 w-64 items-center justify-center rounded-2xl bg-signal font-display text-6xl font-bold text-ink-950 shadow-2xl">
                {user.full_name?.charAt(0)?.toUpperCase()}
              </div>
            )}

            <p className="mt-3 text-center text-sm font-medium text-white">{user.full_name}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Shell({ children }) {
  const { user, token, logout, updateUser } = useAuth();

  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);

  const items = NAV[user.role] || [];
  const stats = useSidebarStats(user, token);

  // Collapsible sidebar (remembered between visits, Ctrl+B toggles it)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('jp-sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('jp-sidebar-collapsed', collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setCollapsed((c) => !c);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-paper">

      {/* MOBILE HEADER */}
      <header className="topbar sticky top-0 z-40 flex h-16 items-center justify-between px-4 backdrop-blur lg:hidden">

        <BrandLockup compact />

        <div className="flex items-center gap-1">
          <NotificationBell />

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg p-2 text-ink-900 hover:bg-paper"
          >
            {mobileOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>

      {/* MOBILE NAV */}
      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-ink-950/30 lg:hidden">
          <div className="mt-16 w-72 bg-ink-900 p-4 shadow-2xl">

            <nav className="space-y-1">
              {items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${
                        isActive
                          ? 'bg-white/10 text-white'
                          : 'text-white/50 hover:bg-white/5 hover:text-white'
                      }`
                    }
                  >
                    <Icon size={18} />
                    <span className="flex-1">{item.label}</span>
                    <NavBadge value={item.badgeKey ? stats[item.badgeKey] : 0} />
                  </NavLink>
                );
              })}

              <NavLink
                to="/settings"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-white/10 text-white'
                      : 'text-white/50 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <SettingsIcon size={18} />
                Settings &amp; privacy
              </NavLink>
            </nav>

          </div>
        </div>
      )}

      <div className="flex min-h-screen">

        {/* SIDEBAR */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 hidden flex-col bg-ink-900 text-white transition-[width] duration-300 lg:flex ${
            collapsed ? 'w-[76px]' : 'w-64'
          }`}
        >

          {/* COLLAPSE TOGGLE */}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute -right-3 top-24 z-50 flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#1a1a1a] text-white/60 shadow-lg transition hover:border-signal/60 hover:text-signal"
          >
            {collapsed ? <ChevronsRight size={13} /> : <ChevronsLeft size={13} />}
          </button>

          {/* NAVIGATION */}
          <div className={`flex-1 overflow-y-auto pb-6 pt-8 ${collapsed ? 'px-3' : 'px-4'}`}>

            <nav>

              {items.map((item, i) => {

                const Icon = item.icon;
                const section = item.section || 'Workspace';
                const showLabel = i === 0 || section !== (items[i - 1].section || 'Workspace');
                const badge = item.badgeKey ? stats[item.badgeKey] : 0;

                return (
                  <div key={item.to}>

                    {showLabel &&
                      (collapsed ? (
                        i > 0 && <div className="mx-3 my-4 h-px bg-white/10" />
                      ) : (
                        <p className={`mb-2.5 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-white/30 ${i > 0 ? 'mt-6' : ''}`}>
                          {section}
                        </p>
                      ))}

                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `group relative mb-1 flex items-center gap-3 rounded-xl py-2 text-sm font-medium outline-none transition-all focus-visible:ring-1 focus-visible:ring-signal/40 ${
                          collapsed ? 'justify-center px-0' : 'pl-2.5 pr-3'
                        } ${
                          isActive
                            ? 'bg-gradient-to-r from-signal/[0.14] to-white/[0.04] text-white shadow-sm'
                            : 'text-white/50 hover:bg-white/[0.05] hover:text-white'
                        }`
                      }
                    >

                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className={`absolute top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-signal shadow-[0_0_12px_rgba(255,122,26,0.8)] ${
                                collapsed ? '-left-3' : '-left-4'
                              }`}
                            />
                          )}

                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                              isActive
                                ? 'bg-signal/20 text-signal'
                                : 'bg-white/[0.04] text-white/40 group-hover:bg-white/10 group-hover:text-white'
                            }`}
                          >
                            <Icon size={17} />
                          </span>

                          {!collapsed && (
                            <>
                              <span className="flex-1">
                                {item.label}
                              </span>

                              <NavBadge value={badge} />

                              {isActive && !badge && (
                                <ChevronRight
                                  size={15}
                                  className="text-signal"
                                />
                              )}
                            </>
                          )}

                          {collapsed && <NavBadge value={badge} dot />}
                        </>
                      )}

                    </NavLink>

                  </div>
                );
              })}

            </nav>

          </div>

          {/* USER */}
          <div className={`border-t border-white/[0.07] ${collapsed ? 'p-3' : 'p-4'}`}>

            {user.role === 'interviewer' && (
              <>
                {!collapsed && <ProgressCard rated={stats.rated} total={stats.total} />}
                <UpNextCard stats={stats} collapsed={collapsed} />
              </>
            )}

            <UserMenu user={user} token={token} updateUser={updateUser} navigate={navigate} align="left" direction="up" className="mb-3">
              {collapsed ? (
                <div className="flex justify-center rounded-xl bg-white/[0.04] p-2 transition hover:bg-white/[0.07]" title={user.full_name}>
                  <span className="relative">
                    <AvatarImage user={user} size={36} />
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-sage ring-2 ring-[#141414]" />
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3 transition hover:bg-white/[0.07]">

                  <span className="relative">
                    <AvatarImage user={user} size={36} />
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-sage ring-2 ring-[#141414]" />
                  </span>

                  <div className="min-w-0 flex-1">

                    <p className="truncate text-sm font-semibold text-white">
                      {user.full_name}
                    </p>

                    <p className="truncate text-[10px] font-bold uppercase tracking-wider text-signal">
                      {ROLE_LABEL[user.role]}
                    </p>

                  </div>

                </div>
              )}
            </UserMenu>

            <NavLink
              to="/settings"
              title={collapsed ? 'Settings & privacy' : undefined}
              className={({ isActive }) =>
                `mb-1.5 flex items-center rounded-xl border text-sm font-medium outline-none transition ${
                  collapsed ? 'justify-center py-2' : 'gap-3 px-3 py-2.5'
                } ${
                  isActive
                    ? 'border-signal/30 bg-white/10 text-white'
                    : 'border-white/[0.07] bg-white/[0.03] text-white/60 hover:bg-white/[0.06] hover:text-white'
                }`
              }
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10">
                <SettingsIcon size={15} />
              </span>
              {!collapsed && (
                <>
                  <span className="flex-1">Settings &amp; privacy</span>
                  <ChevronRight size={15} className="text-white/30" />
                </>
              )}
            </NavLink>

            <button
              onClick={handleLogout}
              title={collapsed ? 'Sign out' : undefined}
              className={`flex w-full items-center rounded-xl py-2.5 text-sm font-medium text-white/40 transition hover:bg-rust/10 hover:text-rust ${
                collapsed ? 'justify-center' : 'gap-3 px-3'
              }`}
            >
              <LogOut size={17} />
              {!collapsed && 'Sign out'}
            </button>

          </div>

        </aside>

        {/* MAIN */}
        <main className={`min-w-0 flex-1 transition-[margin] duration-300 ${collapsed ? 'lg:ml-[76px]' : 'lg:ml-64'}`}>

          {/* DESKTOP TOPBAR: greeting on the left, brand in the middle, account on the right */}
          <div className="topbar hidden h-20 grid-cols-[1fr_auto_1fr] items-center px-8 lg:grid">

            <div className="hidden min-w-0 xl:block">
              <p className="truncate font-display text-sm font-semibold text-ink-950">
                {greeting()}, {user.full_name?.split(' ')[0]}
              </p>
              <p className="mt-0.5 truncate text-xs text-ink-900/45">
                {ROLE_TAGLINE[user.role]} &middot;{' '}
                {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
              </p>
            </div>
            <div className="xl:hidden" />

            <BrandLockup />

            <div className="flex items-center justify-end gap-4">

              <NotificationBell />

              <div className="h-8 w-px bg-ink-900/10" />

              <UserMenu user={user} token={token} updateUser={updateUser} navigate={navigate} align="right">
                <div className="topbar-chip flex items-center gap-3 rounded-full py-1.5 pl-4 pr-1.5">

                  <div className="min-w-0 text-right">
                    <p className="max-w-[180px] truncate text-sm font-semibold leading-tight text-ink-950">
                      {user.full_name}
                    </p>

                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-semibold leading-tight text-signal-dark">
                      <span className="h-1.5 w-1.5 rounded-full bg-sage" aria-hidden="true" />
                      {ROLE_LABEL[user.role]}
                    </p>
                  </div>

                  <AvatarImage user={user} size={38} />

                </div>
              </UserMenu>

            </div>

          </div>

          <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </div>

        </main>

      </div>

    </div>
  );
}