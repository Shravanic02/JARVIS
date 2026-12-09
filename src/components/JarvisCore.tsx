import { motion } from 'motion/react';
import { CoreStatus } from '../types';

interface JarvisCoreProps {
  status: CoreStatus;
  audioLevel?: number;
  size?: 'md' | 'lg';
  onClick?: () => void;
}

const STATUS_LABELS: Record<CoreStatus, string> = {
  idle: 'Standby',
  listening: 'Listening',
  thinking: 'Processing',
  speaking: 'Speaking',
};

export function JarvisCore({ status, audioLevel = 0, size = 'lg', onClick }: JarvisCoreProps) {
  const dimension = size === 'lg' ? 220 : 148;
  const activeScale =
    status === 'listening' || status === 'speaking'
      ? 1 + Math.min(0.14, audioLevel * 0.22)
      : status === 'thinking'
        ? 1.04
        : 1;

  const ringColor =
    status === 'listening'
      ? '#22D3EE'
      : status === 'speaking'
        ? '#38BDF8'
        : status === 'thinking'
          ? '#F59E0B'
          : '#0EA5E9';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`JARVISX AI Core — ${STATUS_LABELS[status]}`}
      className="group relative flex flex-col items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-full cursor-pointer"
      style={{ width: dimension, height: dimension }}
    >
      <div
        className="absolute inset-0 rounded-full blur-2xl opacity-25 transition-opacity duration-300 group-hover:opacity-40"
        style={{ background: `radial-gradient(circle, ${ringColor} 0%, transparent 70%)` }}
      />

      <motion.svg
        width={dimension}
        height={dimension}
        viewBox="0 0 220 220"
        className="overflow-visible"
        animate={{ scale: activeScale }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
      >
        {/* Outer precision ring */}
        <motion.circle
          cx="110"
          cy="110"
          r="98"
          fill="none"
          stroke={ringColor}
          strokeOpacity="0.28"
          strokeWidth="1.5"
          strokeDasharray="10 6 3 6"
          animate={{ rotate: status === 'thinking' ? 360 : 360 }}
          transition={{
            repeat: Infinity,
            ease: 'linear',
            duration: status === 'thinking' ? 6 : status === 'idle' ? 36 : 14,
          }}
          style={{ transformOrigin: '110px 110px' }}
        />

        {/* Counter-rotating segmented arc */}
        <motion.circle
          cx="110"
          cy="110"
          r="80"
          fill="none"
          stroke={ringColor}
          strokeOpacity="0.55"
          strokeWidth="2.5"
          strokeDasharray="44 18 14 18"
          strokeLinecap="round"
          animate={{ rotate: -360 }}
          transition={{
            repeat: Infinity,
            ease: 'linear',
            duration: status === 'thinking' ? 4 : status === 'idle' ? 24 : 9,
          }}
          style={{ transformOrigin: '110px 110px' }}
        />

        {/* Inner containment ring */}
        <circle
          cx="110"
          cy="110"
          r="62"
          fill="rgba(10, 16, 24, 0.88)"
          stroke={ringColor}
          strokeOpacity="0.4"
          strokeWidth="1.25"
        />

        {/* Core energy iris */}
        <motion.circle
          cx="110"
          cy="110"
          r="40"
          fill="none"
          stroke={ringColor}
          strokeWidth="3"
          strokeOpacity="0.85"
          animate={{
            opacity: status === 'idle' ? [0.55, 0.85, 0.55] : [0.75, 1, 0.75],
          }}
          transition={{
            repeat: Infinity,
            duration: status === 'idle' ? 3.2 : 1.1,
            ease: 'easeInOut',
          }}
        />
      </motion.svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
        <span className="font-display text-xs tracking-wider font-semibold text-cyan-200">
          JARVISX
        </span>
        <span className="mt-0.5 text-[11px] font-mono text-slate-400">
          {STATUS_LABELS[status]}
        </span>
      </div>
    </button>
  );
}
