// Two-tone na logo: orange + white, parang SmartAVRent.
export default function Brand({ size = 'lg', tagline = true, className = '' }) {
  const sizes = {
    sm: 'text-xl',
    md: 'text-2xl',
    lg: 'text-5xl sm:text-6xl',
  };

  return (
    <div className={className}>
      <div className={`font-display font-bold leading-none tracking-tight ${sizes[size]}`}>
        <span className="text-signal">Job</span>
        <span className="text-ink-950">Portal</span>
      </div>

      {tagline && (
        <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.32em] text-ink-900/40">
          HR Recruitment &amp; Screening
        </p>
      )}
    </div>
  );
}