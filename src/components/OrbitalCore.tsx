import React from 'react';
import { useI18n } from '../i18n/I18nContext';

interface OrbitalCoreProps {
  size?: 'sm' | 'md' | 'lg';
  thinking?: boolean;
  pendingCount?: number;
  onClick?: () => void;
}

export const OrbitalCore: React.FC<OrbitalCoreProps> = ({
  size = 'lg',
  thinking = false,
  pendingCount = 0,
  onClick,
}) => {
  const { t } = useI18n();
  const dims =
    size === 'sm'
      ? 'w-12 h-12'
      : size === 'md'
        ? 'w-24 h-24'
        : 'w-40 h-40 sm:w-44 sm:h-44';

  const coreDims =
    size === 'sm'
      ? 'w-5 h-5 text-[10px]'
      : size === 'md'
        ? 'w-10 h-10 text-sm'
        : 'w-16 h-16 text-xl';

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-label={onClick ? t('common.coreAria') : t('common.coreLabel')}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${dims} ${
        onClick ? 'cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-full' : ''
      }`}
    >
      {/* Ambient core glow */}
      <div
        className={`absolute inset-2 rounded-full blur-2xl transition-opacity duration-300 ${
          thinking
            ? 'bg-gradient-to-tr from-cyan-400/55 via-violet-500/55 to-fuchsia-500/55 opacity-95'
            : pendingCount > 0
              ? 'bg-gradient-to-tr from-cyan-400/35 via-violet-500/35 to-fuchsia-500/45 opacity-80'
              : 'bg-gradient-to-tr from-cyan-400/30 via-violet-500/30 to-fuchsia-500/30 opacity-70'
        }`}
      />

      {/* Orbital rings SVG */}
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="businessRingCyan" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#818cf8" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="businessRingViolet" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#ec4899" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="businessRingMagenta" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ec4899" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        {/* Outer halo track */}
        <circle
          cx="100"
          cy="100"
          r="90"
          fill="none"
          stroke="rgba(148, 163, 184, 0.16)"
          strokeWidth="1"
          strokeDasharray="3 6"
        />

        {/* Orbit 1 */}
        <g
          className="business-orbit-spin-1"
          style={{ transformOrigin: '100px 100px', animationDuration: thinking ? '5s' : '16s' }}
        >
          <ellipse
            cx="100"
            cy="100"
            rx="84"
            ry="34"
            transform="rotate(-28 100 100)"
            fill="none"
            stroke="url(#businessRingCyan)"
            strokeWidth="2.2"
          />
          <circle cx="174" cy="60" r="4.5" fill="#22d3ee" />
        </g>

        {/* Orbit 2 */}
        <g
          className="business-orbit-spin-2"
          style={{ transformOrigin: '100px 100px', animationDuration: thinking ? '7s' : '22s' }}
        >
          <ellipse
            cx="100"
            cy="100"
            rx="84"
            ry="34"
            transform="rotate(32 100 100)"
            fill="none"
            stroke="url(#businessRingViolet)"
            strokeWidth="2.2"
          />
          <circle cx="28" cy="144" r="4" fill="#c084fc" />
        </g>

        {/* Orbit 3 */}
        <g
          className="business-orbit-spin-3"
          style={{ transformOrigin: '100px 100px', animationDuration: thinking ? '4s' : '11s' }}
        >
          <ellipse
            cx="100"
            cy="100"
            rx="68"
            ry="28"
            transform="rotate(90 100 100)"
            fill="none"
            stroke="url(#businessRingMagenta)"
            strokeWidth="1.8"
          />
          <circle cx="100" cy="32" r="3.8" fill="#f472b6" />
        </g>
      </svg>

      {/* Central Crystalline Sphere */}
      <div
        className={`business-core-breathe absolute rounded-full flex items-center justify-center font-display font-bold tracking-tight text-white bg-gradient-to-br from-cyan-400 via-violet-600 to-fuchsia-600 shadow-[0_0_32px_rgba(34,211,238,0.55)] ring-1 ring-white/40 transition-transform duration-200 ${
          onClick ? 'group-hover:scale-105' : ''
        } ${coreDims}`}
      >
        <div className="absolute inset-[2px] rounded-full bg-[#070c22]/85 flex items-center justify-center">
          <span className="bg-gradient-to-r from-cyan-200 via-white to-fuchsia-200 bg-clip-text text-transparent">
            N
          </span>
        </div>
      </div>
    </Wrapper>
  );
};
