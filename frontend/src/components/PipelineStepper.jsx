const STAGES = ['applied', 'screened', 'shortlisted', 'interviewed', 'hired'];

const LABELS = {
  applied: 'Applied',
  screened: 'Screened',
  shortlisted: 'Shortlisted',
  interviewed: 'Interviewed',
  hired: 'Hired',
  rejected: 'Rejected',
};

export default function PipelineStepper({ status, compact = false }) {
  if (status === 'rejected') {
    return (
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-rust" />
        <span className="text-xs font-semibold uppercase tracking-wide text-rust">Rejected</span>
      </div>
    );
  }

  const currentIndex = STAGES.indexOf(status);

  return (
    <div className="flex items-center">
      {STAGES.map((stage, i) => {
        const reached = i <= currentIndex;
        const isCurrent = i === currentIndex;
        return (
          <div key={stage} className="flex items-center">
            <div className="flex flex-col items-center gap-1">
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold transition
                  ${reached ? 'bg-ink-900 text-white' : 'bg-ink-900/10 text-ink-900/30'}
                  ${isCurrent ? 'ring-2 ring-signal ring-offset-2' : ''}`}
              >
                {i + 1}
              </div>
              {!compact && (
                <span className={`text-[10px] font-medium ${reached ? 'text-ink-900' : 'text-ink-900/30'}`}>
                  {LABELS[stage]}
                </span>
              )}
            </div>
            {i < STAGES.length - 1 && (
              <div className={`mx-1 h-px w-6 sm:w-10 ${i < currentIndex ? 'bg-ink-900' : 'bg-ink-900/10'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}