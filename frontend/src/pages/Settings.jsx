import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Camera, Check, Eye, EyeOff, LogOut, Lock, Mail, ShieldCheck, Trash2, UserCircle, CalendarDays, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import Avatar from '../components/Avatar';

const ROLE_LABEL = {
  hr_manager: 'HR Manager',
  hiring_manager: 'Hiring Manager',
  interviewer: 'Interviewer',
  applicant: 'Applicant',
};

const PASSWORD_RULES = [
  { key: 'length', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { key: 'case', label: 'Upper and lower case letters', test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { key: 'number', label: 'A number', test: (p) => /\d/.test(p) },
  { key: 'symbol', label: 'A symbol (!@#$…)', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const STRENGTH = [
  { label: 'Too short', bar: 'bg-rust', text: 'text-rust' },
  { label: 'Weak', bar: 'bg-rust', text: 'text-rust' },
  { label: 'Fair', bar: 'bg-signal/70', text: 'text-signal-dark' },
  { label: 'Good', bar: 'bg-signal', text: 'text-signal-dark' },
  { label: 'Strong', bar: 'bg-sage', text: 'text-sage' },
];

function Card({ icon: Icon, title, description, children }) {
  return (
    <section className="card mb-6 p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-signal/15 text-signal-dark">
          <Icon size={16} />
        </span>
        <div>
          <h2 className="font-display text-base font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-ink-900/50">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Notice({ tone, children }) {
  const cls = tone === 'error' ? 'bg-rust/10 text-rust' : 'bg-signal/15 text-signal-dark';
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`mb-4 rounded-lg px-3 py-2 text-sm ${cls}`}>
      {children}
    </p>
  );
}

function Toggle({ checked, onChange, disabled, label, description }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink-950">{label}</p>
        <p className="mt-0.5 text-xs text-ink-900/50">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
          checked ? 'bg-signal' : 'bg-ink-900/20'
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : ''
          }`}
          style={{ backgroundColor: '#ffffff' }}
        />
      </button>
    </div>
  );
}

function PasswordField({ label, value, onChange, show, onToggleShow, autoComplete }) {
  return (
    <div>
      <label className="label">{label}</label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          className="input pr-10"
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required
        />
        <button
          type="button"
          onClick={onToggleShow}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-900/40 hover:text-ink-900/70"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  );
}

export default function Settings() {
  const { user, token, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  // ----- photo
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoMsg, setPhotoMsg] = useState({ tone: '', text: '' });

  // ----- preferences / account info
  const [prefs, setPrefs] = useState(null);
  const [memberSince, setMemberSince] = useState(user.created_at || null);
  const [prefBusy, setPrefBusy] = useState(false);
  const [prefMsg, setPrefMsg] = useState({ tone: '', text: '' });

  // ----- password
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .getPreferences(token)
      .then((res) => {
        if (cancelled) return;
        setPrefs(res.preferences);
        if (res.member_since) setMemberSince(res.member_since);
      })
      .catch((err) => !cancelled && setPrefMsg({ tone: 'error', text: `Couldn’t load your preferences. ${err.message}` }));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const passed = useMemo(() => PASSWORD_RULES.filter((r) => r.test(form.newPassword)).length, [form.newPassword]);
  const strength = form.newPassword.length === 0 ? null : STRENGTH[form.newPassword.length < 8 ? 0 : passed];
  const mismatch = form.newPassword.length > 0 && form.confirmPassword.length > 0 && form.newPassword !== form.confirmPassword;

  async function handlePhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setPhotoMsg({ tone: '', text: '' });
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const { user: updated } = await api.uploadAvatar(token, fd);
      updateUser(updated);
      setPhotoMsg({ tone: 'ok', text: 'Profile photo updated.' });
    } catch (err) {
      setPhotoMsg({ tone: 'error', text: err.message });
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePhoto() {
    setPhotoBusy(true);
    setPhotoMsg({ tone: '', text: '' });
    try {
      const { user: updated } = await api.deleteAvatar(token);
      updateUser(updated);
      setPhotoMsg({ tone: 'ok', text: 'Profile photo removed.' });
    } catch (err) {
      setPhotoMsg({ tone: 'error', text: err.message });
    } finally {
      setPhotoBusy(false);
    }
  }

  async function changePref(key, value) {
    const previous = prefs;
    setPrefs({ ...prefs, [key]: value });
    setPrefBusy(true);
    setPrefMsg({ tone: '', text: '' });
    try {
      const res = await api.updatePreferences(token, { [key]: value });
      setPrefs(res.preferences);
      setPrefMsg({ tone: 'ok', text: 'Preferences saved.' });
    } catch (err) {
      setPrefs(previous);
      setPrefMsg({ tone: 'error', text: `Couldn’t save that change. ${err.message}` });
    } finally {
      setPrefBusy(false);
    }
  }

  async function submitPasswordChange(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (form.newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.changePassword(token, form);
      setMessage(res?.message || 'Password updated successfully.');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const since = memberSince
    ? new Date(memberSince).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })
    : '—';

  return (
    <div className="max-w-3xl">
      <header className="mb-6">
        <h1 className="text-2xl font-bold">Settings &amp; privacy</h1>
        <p className="mt-1 text-sm text-ink-900/60">
          Manage the account details and security settings connected to your Job Portal account.
        </p>
      </header>

      {/* PROFILE PHOTO */}
      <Card icon={Camera} title="Profile photo" description="Shown to the hiring team next to your name. PNG, JPG or WEBP, up to 5 MB.">
        {photoMsg.text && <Notice tone={photoMsg.tone}>{photoMsg.text}</Notice>}
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={user.full_name} src={user.avatar_path} size={80} zoomable />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-signal text-sm" disabled={photoBusy} onClick={() => fileRef.current?.click()}>
              <Camera size={15} />
              {photoBusy ? 'Working…' : user.avatar_path ? 'Change photo' : 'Upload photo'}
            </button>
            {user.avatar_path && (
              <button type="button" className="btn-ghost text-sm" disabled={photoBusy} onClick={removePhoto}>
                <Trash2 size={15} /> Remove
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handlePhoto} />
        </div>
      </Card>

      {/* ACCOUNT */}
      <Card icon={UserCircle} title="Account">
        <dl className="space-y-3 text-sm">
          <div className="flex items-center gap-3">
            <UserCircle size={16} className="text-ink-900/40" />
            <dt className="w-28 shrink-0 text-ink-900/50">Full name</dt>
            <dd className="font-medium text-ink-950">{user.full_name}</dd>
          </div>
          <div className="flex items-center gap-3">
            <Mail size={16} className="text-ink-900/40" />
            <dt className="w-28 shrink-0 text-ink-900/50">Email</dt>
            <dd className="min-w-0 break-all font-medium text-ink-950">{user.email}</dd>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck size={16} className="text-ink-900/40" />
            <dt className="w-28 shrink-0 text-ink-900/50">Role</dt>
            <dd className="font-medium text-ink-950">{ROLE_LABEL[user.role] || user.role}</dd>
          </div>
          <div className="flex items-center gap-3">
            <CalendarDays size={16} className="text-ink-900/40" />
            <dt className="w-28 shrink-0 text-ink-900/50">Member since</dt>
            <dd className="font-medium text-ink-950">{since}</dd>
          </div>
        </dl>
      </Card>

      {/* NOTIFICATIONS */}
      <Card icon={Bell} title="Notifications" description="Choose how Job Portal keeps you updated.">
        {prefMsg.text && <Notice tone={prefMsg.tone}>{prefMsg.text}</Notice>}
        {!prefs ? (
          !prefMsg.text && <p className="text-sm text-ink-900/50">Loading your preferences&hellip;</p>
        ) : (
          <div className="divide-y divide-ink-900/[0.07]">
            <Toggle
              label="In-app notifications"
              description="Show updates under the bell icon at the top of the page."
              checked={prefs.in_app_notifications}
              disabled={prefBusy}
              onChange={(v) => changePref('in_app_notifications', v)}
            />
            {user.role === 'applicant' && (
              <Toggle
                label="Email updates"
                description="Get an email when your application status changes or an interview is scheduled."
                checked={prefs.email_notifications}
                disabled={prefBusy}
                onChange={(v) => changePref('email_notifications', v)}
              />
            )}
          </div>
        )}
      </Card>

      {/* SECURITY */}
      <Card icon={Lock} title="Change password">
        {message && <Notice tone="ok">{message}</Notice>}
        {error && <Notice tone="error">{error}</Notice>}

        <form onSubmit={submitPasswordChange} className="space-y-4">
          <PasswordField
            label="Current password"
            value={form.currentPassword}
            onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
            show={showCurrent}
            onToggleShow={() => setShowCurrent((s) => !s)}
            autoComplete="current-password"
          />

          <div>
            <PasswordField
              label="New password"
              value={form.newPassword}
              onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
              show={showNew}
              onToggleShow={() => setShowNew((s) => !s)}
              autoComplete="new-password"
            />
            {strength && (
              <div className="mt-2" aria-live="polite">
                <div className="flex gap-1">
                  {[1, 2, 3, 4].map((i) => (
                    <span
                      key={i}
                      className={`h-1.5 flex-1 rounded-full ${i <= (form.newPassword.length < 8 ? 1 : passed) ? strength.bar : 'bg-ink-900/10'}`}
                    />
                  ))}
                </div>
                <p className={`mt-1 text-xs font-semibold ${strength.text}`}>{strength.label}</p>
              </div>
            )}
            <ul className="mt-2 grid gap-1 sm:grid-cols-2">
              {PASSWORD_RULES.map((r) => {
                const ok = r.test(form.newPassword);
                return (
                  <li key={r.key} className={`flex items-center gap-1.5 text-xs ${ok ? 'text-sage' : 'text-ink-900/40'}`}>
                    {ok ? <Check size={12} /> : <X size={12} />}
                    {r.label}
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <PasswordField
              label="Confirm new password"
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              show={showConfirm}
              onToggleShow={() => setShowConfirm((s) => !s)}
              autoComplete="new-password"
            />
            {mismatch && <p className="mt-1 text-xs text-rust">Passwords don&rsquo;t match yet.</p>}
          </div>

          <button className="btn-primary text-sm" disabled={saving}>
            {saving ? 'Updating…' : 'Update password'}
          </button>
        </form>
      </Card>

      {/* SESSION */}
      <Card icon={LogOut} title="Session" description="Sign out of Job Portal on this device.">
        <button type="button" className="btn-ghost text-sm" onClick={handleLogout}>
          <LogOut size={15} /> Sign out
        </button>
      </Card>
    </div>
  );
}
