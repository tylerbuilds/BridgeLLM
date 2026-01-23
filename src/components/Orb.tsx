import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import type { AssistantStatus } from '../stores/assistant';

interface OrbProps {
  status: AssistantStatus;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
}

const sizeClasses = {
  sm: 'w-12 h-12',
  md: 'w-20 h-20',
  lg: 'w-32 h-32',
};

const statusColors = {
  idle: 'from-indigo-500 to-purple-600',
  listening: 'from-green-400 to-emerald-600',
  thinking: 'from-amber-400 to-orange-600',
  speaking: 'from-blue-400 to-cyan-600',
  error: 'from-red-500 to-rose-700',
};

const statusAnimations = {
  idle: {
    scale: [1, 1.05, 1],
    transition: {
      duration: 3,
      repeat: Infinity,
      ease: 'easeInOut',
    },
  },
  listening: {
    scale: [1, 1.15, 1],
    transition: {
      duration: 1,
      repeat: Infinity,
      ease: 'easeInOut',
    },
  },
  thinking: {
    rotate: [0, 360],
    transition: {
      duration: 2,
      repeat: Infinity,
      ease: 'linear',
    },
  },
  speaking: {
    scale: [1, 1.1, 0.95, 1.05, 1],
    transition: {
      duration: 0.5,
      repeat: Infinity,
      ease: 'easeInOut',
    },
  },
  error: {
    x: [-2, 2, -2, 2, 0],
    transition: {
      duration: 0.5,
      repeat: 2,
    },
  },
};

export function Orb({ status, size = 'md', onClick }: OrbProps) {
  return (
    <div className="relative flex items-center justify-center">
      {/* Glow effect */}
      <motion.div
        className={clsx(
          'absolute rounded-full bg-gradient-to-br opacity-30 blur-xl',
          sizeClasses[size],
          statusColors[status]
        )}
        animate={statusAnimations[status]}
      />

      {/* Main orb */}
      <motion.button
        className={clsx(
          'relative rounded-full bg-gradient-to-br shadow-lg cursor-pointer',
          'border border-white/10 backdrop-blur-sm',
          'flex items-center justify-center',
          'hover:opacity-90 transition-opacity',
          sizeClasses[size],
          statusColors[status]
        )}
        animate={statusAnimations[status]}
        onClick={onClick}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        {/* Inner highlight */}
        <div className="absolute inset-2 rounded-full bg-white/20" />

        {/* Status icon */}
        <StatusIcon status={status} />
      </motion.button>

      {/* Pulse rings for listening state */}
      {status === 'listening' && (
        <>
          <motion.div
            className={clsx(
              'absolute rounded-full border-2 border-green-400',
              sizeClasses[size]
            )}
            initial={{ scale: 1, opacity: 0.8 }}
            animate={{ scale: 1.5, opacity: 0 }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: 'easeOut',
            }}
          />
          <motion.div
            className={clsx(
              'absolute rounded-full border-2 border-green-400',
              sizeClasses[size]
            )}
            initial={{ scale: 1, opacity: 0.8 }}
            animate={{ scale: 1.5, opacity: 0 }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: 'easeOut',
              delay: 0.5,
            }}
          />
        </>
      )}
    </div>
  );
}

function StatusIcon({ status }: { status: AssistantStatus }) {
  const iconClass = 'w-6 h-6 text-white';

  switch (status) {
    case 'idle':
      return (
        <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
      );
    case 'listening':
      return (
        <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
      );
    case 'thinking':
      return (
        <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
      );
    case 'speaking':
      return (
        <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
        </svg>
      );
    case 'error':
      return (
        <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      );
  }
}
