import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// Profile photo with an initials fallback. With `zoomable`, clicking a real photo opens it full-size.
export default function Avatar({ name = '', src = null, size = 40, rounded = 'rounded-full', zoomable = false, className = '' }) {
  const [broken, setBroken] = useState(false);
  const [open, setOpen] = useState(false);
  const url = src && !broken ? (src.startsWith('/') ? src : `/${src}`) : null;
  const initials = name.split(' ').filter(Boolean).map((x) => x[0]).join('').slice(0, 2).toUpperCase() || '?';

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const face = (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden bg-signal font-display font-bold text-ink-950 ${rounded} ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }}
    >
      {url ? (
        <img src={url} alt={name} className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        initials
      )}
    </span>
  );

  if (!zoomable || !url) return face;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`View ${name}'s photo`}
        className={`shrink-0 transition hover:ring-2 hover:ring-signal/60 ${rounded}`}
      >
        {face}
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-ink-950/70 p-6"
            onClick={() => setOpen(false)}
          >
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close photo"
                className="absolute -right-3 -top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink-950 shadow-lg"
              >
                <X size={16} />
              </button>
              <img src={url} alt={name} className="max-h-[80vh] max-w-[85vw] rounded-2xl object-contain shadow-2xl" />
              <p className="mt-3 text-center text-sm font-medium text-white">{name}</p>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
