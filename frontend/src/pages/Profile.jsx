import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Phone,
  MapPin,
  Sparkles,
  Link2,
  Briefcase,
  GraduationCap,
  CheckCircle2,
  Save,
  CalendarDays,
  Award,
  ShieldAlert,
  User,
  FileText,
  UploadCloud,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const EMPTY_FORM = {
  phone: '',
  address: '',
  summary: '',
  linkedin_url: '',
  skills: '',
  work_experience: '',
  education: '',
  date_of_birth: '',
  gender: '',
  certifications: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
};

function FieldGroup({ icon: Icon, title, hint, children, last }) {
  return (
    <div className={`p-6 ${!last ? 'border-b border-ink-900/[0.06]' : ''}`}>
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-signal/15 text-signal-dark">
          <Icon size={17} />
        </span>
        <div>
          <h3 className="font-display text-sm font-bold text-ink-950">{title}</h3>
          {hint && <p className="mt-0.5 text-xs text-ink-900/45">{hint}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

function CompletenessRing({ percent }) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;

  return (
    <div className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center">
      <svg width="76" height="76" viewBox="0 0 76 76" className="-rotate-90">
        <circle cx="38" cy="38" r={radius} fill="none" stroke="currentColor" strokeWidth="6" className="text-ink-900/[0.07]" />
        <circle
          cx="38"
          cy="38"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="text-signal transition-all duration-700"
        />
      </svg>
      <span className="absolute font-display text-base font-bold text-ink-950">{percent}%</span>
    </div>
  );
}

export default function Profile() {
  const { user, token } = useAuth();
  const [profile, setProfile] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const editInputRef = useRef(null);

  async function refresh() {
    const [{ profile }, { resumes }] = await Promise.all([api.myProfile(token), api.myResumes(token)]);
    setProfile(profile);
    setForm({
      phone: profile.phone || '',
      address: profile.address || '',
      summary: profile.summary || '',
      linkedin_url: profile.linkedin_url || '',
      skills: profile.skills || '',
      work_experience: profile.work_experience || '',
      education: profile.education || '',
      date_of_birth: profile.date_of_birth ? String(profile.date_of_birth).slice(0, 10) : '',
      gender: profile.gender || '',
      certifications: profile.certifications || '',
      emergency_contact_name: profile.emergency_contact_name || '',
      emergency_contact_phone: profile.emergency_contact_phone || '',
    });
    setResumes(resumes);
  }

  useEffect(() => {
    refresh();
  }, []);

  const skillChips = useMemo(
    () => form.skills.split(',').map((s) => s.trim()).filter(Boolean),
    [form.skills]
  );

  const certChips = useMemo(
    () => form.certifications.split(',').map((s) => s.trim()).filter(Boolean),
    [form.certifications]
  );

  const completeness = useMemo(() => {
    const fields = Object.values(form);
    const filled = fields.filter((v) => v.trim().length > 0).length;
    return Math.round((filled / fields.length) * 100);
  }, [form]);

  async function saveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await api.updateMyProfile(token, form);
      setMessage('Profile saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function uploadResume(e) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setMessage('');
    setError('');
    try {
      const fd = new FormData();
      fd.append('resume', file);
      await api.uploadResume(token, fd);
      setFile(null);
      e.target.reset();
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  function startEdit(resumeId) {
    setEditingId(resumeId);
    setTimeout(() => editInputRef.current?.click(), 0);
  }

  async function onEditFileChosen(e, resumeId) {
    const chosen = e.target.files?.[0];
    e.target.value = '';
    if (!chosen) {
      setEditingId(null);
      return;
    }
    setMessage('');
    setError('');
    try {
      const fd = new FormData();
      fd.append('resume', chosen);
      await api.replaceResume(token, resumeId, fd);
      await refresh();
      setMessage('Resume updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setEditingId(null);
    }
  }

  async function deleteResume(resumeId) {
    if (!window.confirm('Delete this resume? This cannot be undone.')) return;
    setDeletingId(resumeId);
    setMessage('');
    setError('');
    try {
      await api.deleteResume(token, resumeId);
      await refresh();
      setMessage('Resume deleted.');
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  if (!profile) {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-900/50">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-900/20 border-t-signal" />
        Loading profile&hellip;
      </div>
    );
  }

  const avatarUrl = user?.avatar_path ? `/${user.avatar_path}` : null;

  return (
    <div className="animate-fade-up">
      <header className="mb-6">
        <h1 className="page-title">My profile</h1>
        <p className="page-subtitle">Keep your details and resumes current so screening reflects your best fit.</p>
      </header>

      {message && (
        <p className="mb-4 flex items-center gap-2 rounded-lg bg-sage-light px-3 py-2 text-sm font-medium text-sage">
          <CheckCircle2 size={15} />
          {message}
        </p>
      )}
      {error && (
        <p className="mb-4 rounded-lg bg-rust-light px-3 py-2 text-sm font-medium text-rust">{error}</p>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">

        {/* SIDEBAR — identity + completeness, sticky on desktop */}
        <div className="lg:sticky lg:top-6 lg:self-start">
          <div className="card overflow-hidden">
            <div className="h-14 bg-gradient-to-r from-ink-900 via-ink-800 to-ink-900" />
            <div className="-mt-8 px-5 pb-5">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-signal font-display text-xl font-bold text-ink-950 shadow-lg">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={user.full_name} className="h-full w-full object-cover" />
                ) : (
                  <span>{user?.full_name?.charAt(0)?.toUpperCase()}</span>
                )}
              </div>

              <h2 className="mt-3 text-base font-bold text-ink-950">{user?.full_name}</h2>
              <p className="text-xs font-bold uppercase tracking-wider text-signal-dark">Applicant</p>

              <div className="mt-5 flex items-center gap-4 border-t border-ink-900/[0.06] pt-5">
                <CompletenessRing percent={completeness} />
                <div>
                  <p className="text-xs font-semibold text-ink-900/60">Profile completeness</p>
                  <p className="mt-0.5 text-[11px] text-ink-900/40">
                    {resumes.length} resume{resumes.length !== 1 ? 's' : ''} &middot; {skillChips.length} skill{skillChips.length !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              <button form="profile-form" className="btn-primary mt-5 w-full text-sm" disabled={saving}>
                <Save size={15} />
                {saving ? 'Saving…' : 'Save profile'}
              </button>
            </div>
          </div>
        </div>

        {/* MAIN COLUMN */}
        <div className="space-y-5">

          {/* RESUMES — elevated near the top since it drives screening */}
          <div className="card overflow-hidden">
            <FieldGroup icon={FileText} title="Resumes" hint="PDF or DOCX. JobPortal extracts the text automatically for screening." last>
              <label className="mb-5 flex cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-dashed border-ink-900/15 bg-paper px-4 py-4 transition hover:border-signal/40 hover:bg-signal/5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-ink-900/50 shadow-sm">
                    <UploadCloud size={16} />
                  </span>
                  <span className="text-sm text-ink-900/60">
                    {file ? file.name : 'Click to choose a PDF, DOCX, PNG, or JPG'}
                  </span>
                </div>
                <input
                  type="file"
                  accept=".pdf,.docx,.png,.jpg,.jpeg"
                  onChange={(e) => setFile(e.target.files[0])}
                  className="hidden"
                />
              </label>

              {file && (
                <button
                  type="button"
                  onClick={uploadResume}
                  disabled={uploading}
                  className="btn-signal mb-5 text-xs"
                >
                  {uploading ? 'Uploading…' : 'Upload resume'}
                </button>
              )}

              {resumes.length === 0 ? (
                <p className="text-sm text-ink-900/50">No resumes uploaded yet.</p>
              ) : (
                <ul className="space-y-2">
                  {resumes.map((r) => (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper px-4 py-3 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <FileText size={15} className="text-ink-900/30" />
                        <span className="font-mono text-xs font-bold uppercase text-ink-900/50">
                          {r.file_format}
                        </span>
                        <span className="text-ink-900/40">&middot; {new Date(r.uploaded_at).toLocaleString()}</span>
                      </div>

                      <div className="flex items-center gap-3">
                        {r.file_format === 'scanned' && !r.parsed_text && (
                          <span className="text-xs font-medium text-rust">Awaiting OCR / manual review</span>
                        )}

                        <button
                          type="button"
                          onClick={() => startEdit(r.id)}
                          disabled={editingId === r.id || deletingId === r.id}
                          className="text-xs font-semibold text-signal-dark hover:underline disabled:opacity-50"
                        >
                          {editingId === r.id ? 'Choosing…' : 'Edit'}
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteResume(r.id)}
                          disabled={deletingId === r.id || editingId === r.id}
                          className="text-xs font-semibold text-rust hover:underline disabled:opacity-50"
                        >
                          {deletingId === r.id ? 'Deleting…' : 'Delete'}
                        </button>

                        {editingId === r.id && (
                          <input
                            ref={editInputRef}
                            type="file"
                            accept=".pdf,.docx,.png,.jpg,.jpeg"
                            className="hidden"
                            onChange={(e) => onEditFileChosen(e, r.id)}
                          />
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </FieldGroup>
          </div>

          <form id="profile-form" onSubmit={saveProfile} className="space-y-5">

            <div className="card overflow-hidden">
              <FieldGroup icon={User} title="Personal information" hint="Basic details on file for your application">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays size={11} /> Date of birth
                      </span>
                    </label>
                    <input
                      type="date"
                      className="input"
                      value={form.date_of_birth}
                      onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Gender</label>
                    <select
                      className="input"
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    >
                      <option value="">Prefer not to say</option>
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                      <option value="non_binary">Non-binary</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>
              </FieldGroup>

              <FieldGroup icon={Phone} title="Contact information" hint="How the hiring team can reach you" last>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">Phone</label>
                    <input
                      className="input"
                      placeholder="e.g. 0917 123 4567"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={11} /> Address
                      </span>
                    </label>
                    <input
                      className="input"
                      placeholder="City, Province"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                    />
                  </div>
                </div>
              </FieldGroup>
            </div>

            <div className="card overflow-hidden">
              <FieldGroup icon={Sparkles} title="Professional summary" hint="A short intro that appears on your profile">
                <textarea
                  className="input"
                  rows={3}
                  placeholder="Tell recruiters a bit about your background and what you're great at..."
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                />
              </FieldGroup>

              <FieldGroup icon={Sparkles} title="Skills" hint="Separate each skill with a comma">
                <textarea
                  className="input"
                  rows={2}
                  placeholder="e.g. React, Node.js, SQL, Project Management"
                  value={form.skills}
                  onChange={(e) => setForm({ ...form, skills: e.target.value })}
                />
                {skillChips.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {skillChips.map((skill, i) => (
                      <span
                        key={`${skill}-${i}`}
                        className="rounded-full bg-signal/15 px-3 py-1 text-xs font-semibold text-signal-dark"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </FieldGroup>

              <FieldGroup icon={Link2} title="Online presence" last>
                <input
                  className="input"
                  placeholder="https://linkedin.com/in/your-name"
                  value={form.linkedin_url}
                  onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
                />
              </FieldGroup>
            </div>

            <div className="card overflow-hidden">
              <FieldGroup icon={Briefcase} title="Work experience">
                <textarea
                  className="input"
                  rows={4}
                  placeholder="e.g. Frontend Developer at Acme Co. (2023–2025) — built and maintained..."
                  value={form.work_experience}
                  onChange={(e) => setForm({ ...form, work_experience: e.target.value })}
                />
              </FieldGroup>

              <FieldGroup icon={GraduationCap} title="Education">
                <textarea
                  className="input"
                  rows={3}
                  placeholder="e.g. BS Computer Science, University of Cebu (2019–2023)"
                  value={form.education}
                  onChange={(e) => setForm({ ...form, education: e.target.value })}
                />
              </FieldGroup>

              <FieldGroup icon={Award} title="Certifications & awards" hint="Separate each one with a comma" last>
                <textarea
                  className="input"
                  rows={2}
                  placeholder="e.g. AWS Certified Developer, Dean's Lister 2022"
                  value={form.certifications}
                  onChange={(e) => setForm({ ...form, certifications: e.target.value })}
                />
                {certChips.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {certChips.map((cert, i) => (
                      <span
                        key={`${cert}-${i}`}
                        className="inline-flex items-center gap-1 rounded-full bg-sage-light px-3 py-1 text-xs font-semibold text-sage"
                      >
                        <Award size={11} />
                        {cert}
                      </span>
                    ))}
                  </div>
                )}
              </FieldGroup>
            </div>

            <div className="card overflow-hidden">
              <FieldGroup
                icon={ShieldAlert}
                title="Emergency contact"
                hint="Who should we reach out to in case of an emergency"
                last
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">Contact name</label>
                    <input
                      className="input"
                      placeholder="e.g. Maria Santos"
                      value={form.emergency_contact_name}
                      onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Contact phone</label>
                    <input
                      className="input"
                      placeholder="e.g. 0917 987 6543"
                      value={form.emergency_contact_phone}
                      onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })}
                    />
                  </div>
                </div>
              </FieldGroup>
            </div>

            {/* Mobile-only save button, since the sidebar isn't sticky-visible below lg */}
            <div className="flex justify-end lg:hidden">
              <button className="btn-primary text-sm" disabled={saving}>
                <Save size={15} />
                {saving ? 'Saving…' : 'Save profile'}
              </button>
            </div>

          </form>

        </div>
      </div>
    </div>
  );
}