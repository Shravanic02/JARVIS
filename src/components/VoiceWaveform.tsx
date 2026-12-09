import { CoreStatus } from '../types';

interface VoiceWaveformProps {
  levels: number[];
  status: CoreStatus;
}

export function VoiceWaveform({ levels, status }: VoiceWaveformProps) {
  const isActive = status === 'listening' || status === 'speaking';

  return (
    <div
      className="h-16 w-full flex items-center justify-center gap-1.5 px-4 bg-[#070C13] border border-sky-400/15 rounded-xl"
      aria-label="Voice waveform"
    >
      {levels.map((val, idx) => {
        const clamped = Math.max(0.08, Math.min(1, val));
        const heightPct = isActive ? Math.round(clamped * 100) : 12;
        return (
          <div
            key={idx}
            className="w-1.5 rounded-full transition-transform duration-100"
            style={{
              height: '44px',
              transform: `scaleY(${heightPct / 100})`,
              backgroundColor:
                status === 'listening'
                  ? '#22D3EE'
                  : status === 'speaking'
                    ? '#38BDF8'
                    : status === 'thinking'
                      ? '#F59E0B'
                      : 'rgba(148, 163, 184, 0.35)',
            }}
          />
        );
      })}
    </div>
  );
}
