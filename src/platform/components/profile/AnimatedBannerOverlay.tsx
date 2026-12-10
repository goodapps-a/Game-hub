import React from 'react';
import { ProfileBannerCode } from '../../types/platform';

export type AnimatedBannerTheme =
  | 'persepolis_storm'
  | 'isfahan_night'
  | 'damavand_snow'
  | 'shiraz_petals';

export function isAnimatedBannerCode(
  code?: string | null
): code is AnimatedBannerTheme {
  return (
    code === 'persepolis_storm' ||
    code === 'isfahan_night' ||
    code === 'damavand_snow' ||
    code === 'shiraz_petals'
  );
}

interface AnimatedBannerOverlayProps {
  theme: AnimatedBannerTheme;
}

/**
 * Mathematically seamless infinite-loop atmospheric overlays for Iranian banners.
 * Every translating track renders two identical 50%-width SVG tiles inside a 200%-wide
 * strip animated linearly from translate3d(0,0,0) -> translate3d(-50%,0,0), guaranteeing
 * frame 100% is pixel-identical to frame 0% with zero visual jump on loop wrap.
 */
export const AnimatedBannerOverlay: React.FC<AnimatedBannerOverlayProps> = ({
  theme,
}) => {
  if (theme === 'persepolis_storm') {
    const farDustTile = (
      <g>
        <path
          d="M0 118 Q 95 92, 210 112 T 400 105 L 400 180 L 0 180 Z"
          fill="url(#ps-haze)"
          opacity="0.52"
        />
        <path
          d="M0 78 Q 120 58, 250 84 T 400 72 L 400 135 L 0 135 Z"
          fill="url(#ps-haze)"
          opacity="0.34"
        />
        <ellipse cx="90" cy="64" rx="78" ry="18" fill="#F2BE6B" opacity="0.16" />
        <ellipse cx="290" cy="96" rx="95" ry="22" fill="#E39C48" opacity="0.2" />
      </g>
    );

    const midStreaksTile = (
      <g strokeLinecap="round">
        <line x1="15" y1="42" x2="115" y2="30" stroke="#F8D794" strokeWidth="1.6" opacity="0.48" />
        <line x1="140" y1="88" x2="275" y2="70" stroke="#F0B962" strokeWidth="2.1" opacity="0.52" />
        <line x1="255" y1="34" x2="365" y2="21" stroke="#FCE3AE" strokeWidth="1.3" opacity="0.42" />
        <line x1="45" y1="138" x2="185" y2="118" stroke="#E8A64B" strokeWidth="2.4" opacity="0.56" />
        <line x1="225" y1="148" x2="385" y2="128" stroke="#F6CB7F" strokeWidth="1.8" opacity="0.5" />
        <line x1="88" y1="68" x2="165" y2="59" stroke="#FFF1C9" strokeWidth="1.1" opacity="0.4" />
        <line x1="305" y1="104" x2="395" y2="92" stroke="#F5C778" strokeWidth="1.7" opacity="0.45" />
      </g>
    );

    const nearGrainsTile = (
      <g fill="#FFE6B3">
        <circle cx="28" cy="36" r="1.4" opacity="0.72" />
        <circle cx="74" cy="112" r="1.8" opacity="0.68" />
        <circle cx="118" cy="58" r="1.2" opacity="0.62" />
        <circle cx="164" cy="144" r="2.0" opacity="0.75" />
        <circle cx="212" cy="40" r="1.5" opacity="0.65" />
        <circle cx="258" cy="96" r="1.7" opacity="0.72" />
        <circle cx="308" cy="136" r="1.3" opacity="0.6" />
        <circle cx="352" cy="64" r="1.9" opacity="0.76" />
        <circle cx="386" cy="118" r="1.4" opacity="0.64" />
        <ellipse cx="136" cy="92" rx="14" ry="1.1" opacity="0.46" transform="rotate(-7 136 92)" />
        <ellipse cx="322" cy="48" rx="18" ry="1.2" opacity="0.48" transform="rotate(-7 322 48)" />
      </g>
    );

    return (
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden"
        data-animated-banner="persepolis_storm"
        aria-hidden="true"
      >
        {/* Warm desert amber sunset pulse (exact 0% == 100% sinusoidal loop) */}
        <div
          className="absolute inset-0 eyvan-banner-breath"
          style={{
            background:
              'radial-gradient(ellipse at 22% 52%, rgba(246, 184, 88, 0.32) 0%, rgba(196, 114, 38, 0.14) 55%, rgba(28, 16, 8, 0.25) 100%)',
          }}
        />

        {/* Far rolling desert sand veil (seamless 2x tile loop) */}
        <div className="absolute inset-y-0 left-0 w-[200%] h-full eyvan-loop-x-slow">
          <svg
            viewBox="0 0 800 180"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="ps-haze" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F5C470" stopOpacity="0" />
                <stop offset="55%" stopColor="#E6A54D" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#8C4E1C" stopOpacity="0.62" />
              </linearGradient>
            </defs>
            <g transform="translate(0, 0)">{farDustTile}</g>
            <g transform="translate(400, 0)">{farDustTile}</g>
          </svg>
        </div>

        {/* Mid wind-blown sand ribbons */}
        <div className="absolute inset-y-0 left-0 w-[200%] h-full eyvan-loop-x-mid">
          <svg
            viewBox="0 0 800 180"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <g transform="translate(0, 0)">{midStreaksTile}</g>
            <g transform="translate(400, 0)">{midStreaksTile}</g>
          </svg>
        </div>

        {/* Foreground sparkling sand motes */}
        <div className="absolute inset-y-0 left-0 w-[200%] h-full eyvan-loop-x-fast">
          <svg
            viewBox="0 0 800 180"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <g transform="translate(0, 0)">{nearGrainsTile}</g>
            <g transform="translate(400, 0)">{nearGrainsTile}</g>
          </svg>
        </div>
      </div>
    );
  }

  if (theme === 'isfahan_night') {
    const lanternTile = (
      <g>
        <circle cx="52" cy="54" r="3.4" fill="#FDE68A" opacity="0.88" />
        <circle cx="52" cy="54" r="11" fill="#F59E0B" opacity="0.22" />
        <circle cx="158" cy="34" r="2.6" fill="#FEF3C7" opacity="0.82" />
        <circle cx="158" cy="34" r="9" fill="#38BDF8" opacity="0.18" />
        <circle cx="246" cy="72" r="3.8" fill="#FCD34D" opacity="0.9" />
        <circle cx="246" cy="72" r="12" fill="#F59E0B" opacity="0.24" />
        <circle cx="338" cy="44" r="2.9" fill="#FDE68A" opacity="0.85" />
        <circle cx="338" cy="44" r="10" fill="#2DD4BF" opacity="0.2" />
        <circle cx="104" cy="116" r="2.1" fill="#67E8F9" opacity="0.72" />
        <circle cx="294" cy="126" r="2.4" fill="#FDE68A" opacity="0.78" />
      </g>
    );

    return (
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden"
        data-animated-banner="isfahan_night"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 eyvan-banner-breath"
          style={{
            background:
              'radial-gradient(ellipse at 55% 28%, rgba(45, 212, 191, 0.22) 0%, rgba(15, 23, 62, 0.34) 60%, rgba(6, 12, 30, 0.52) 100%)',
          }}
        />
        <div className="absolute inset-y-0 left-0 w-[200%] h-full eyvan-loop-x-slow">
          <svg viewBox="0 0 800 180" preserveAspectRatio="none" className="w-full h-full">
            <g transform="translate(0, 0)">{lanternTile}</g>
            <g transform="translate(400, 0)">{lanternTile}</g>
          </svg>
        </div>
      </div>
    );
  }

  if (theme === 'damavand_snow') {
    const snowTile = (
      <g fill="#F0F9FF">
        <circle cx="24" cy="26" r="2.1" opacity="0.85" />
        <circle cx="72" cy="84" r="1.6" opacity="0.72" />
        <circle cx="118" cy="44" r="2.4" opacity="0.88" />
        <circle cx="164" cy="122" r="1.8" opacity="0.75" />
        <circle cx="212" cy="64" r="2.2" opacity="0.82" />
        <circle cx="262" cy="24" r="1.5" opacity="0.7" />
        <circle cx="306" cy="104" r="2.5" opacity="0.86" />
        <circle cx="356" cy="52" r="1.9" opacity="0.78" />
        <line x1="35" y1="62" x2="110" y2="86" stroke="#E0F2FE" strokeWidth="1.2" opacity="0.32" />
        <line x1="215" y1="30" x2="310" y2="60" stroke="#BAE6FD" strokeWidth="1.4" opacity="0.35" />
      </g>
    );

    return (
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden"
        data-animated-banner="damavand_snow"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(15, 39, 68, 0.45) 0%, rgba(30, 64, 110, 0.25) 55%, rgba(224, 242, 254, 0.16) 100%)',
          }}
        />
        <div className="absolute inset-y-0 left-0 w-[200%] h-full eyvan-loop-x-mid">
          <svg viewBox="0 0 800 180" preserveAspectRatio="none" className="w-full h-full">
            <g transform="translate(0, 0)">{snowTile}</g>
            <g transform="translate(400, 0)">{snowTile}</g>
          </svg>
        </div>
        <div className="absolute inset-y-0 left-0 w-[200%] h-full eyvan-loop-x-fast opacity-70">
          <svg viewBox="0 0 800 180" preserveAspectRatio="none" className="w-full h-full">
            <g transform="translate(180, 14)">{snowTile}</g>
            <g transform="translate(580, 14)">{snowTile}</g>
          </svg>
        </div>
      </div>
    );
  }

  // shiraz_petals
  const petalTile = (
    <g>
      <ellipse cx="44" cy="48" rx="6" ry="2.7" fill="#FDE68A" opacity="0.82" transform="rotate(-24 44 48)" />
      <ellipse cx="122" cy="108" rx="5.5" ry="2.4" fill="#FBCFE8" opacity="0.78" transform="rotate(18 122 108)" />
      <ellipse cx="198" cy="42" rx="6.5" ry="2.8" fill="#FDE68A" opacity="0.85" transform="rotate(-14 198 42)" />
      <ellipse cx="274" cy="96" rx="5.8" ry="2.5" fill="#F9A8D4" opacity="0.74" transform="rotate(26 274 96)" />
      <ellipse cx="348" cy="58" rx="6" ry="2.6" fill="#FEF08A" opacity="0.84" transform="rotate(-30 348 58)" />
      <circle cx="84" cy="74" r="2.2" fill="#FDE047" opacity="0.72" />
      <circle cx="242" cy="134" r="2.4" fill="#FDE047" opacity="0.76" />
      <circle cx="372" cy="118" r="2" fill="#FEF08A" opacity="0.68" />
    </g>
  );

  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden"
      data-animated-banner="shiraz_petals"
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 eyvan-banner-breath"
        style={{
          background:
            'radial-gradient(ellipse at 72% 45%, rgba(251, 191, 36, 0.2) 0%, rgba(190, 24, 93, 0.14) 60%, transparent 100%)',
        }}
      />
      <div className="absolute inset-y-0 left-0 w-[200%] h-full eyvan-loop-x-slow">
        <svg viewBox="0 0 800 180" preserveAspectRatio="none" className="w-full h-full">
          <g transform="translate(0, 0)">{petalTile}</g>
          <g transform="translate(400, 0)">{petalTile}</g>
        </svg>
      </div>
    </div>
  );
};

export function resolveAnimatedBannerTheme(
  bannerCode?: ProfileBannerCode | string | null
): AnimatedBannerTheme | null {
  if (!bannerCode) return null;
  if (isAnimatedBannerCode(bannerCode)) return bannerCode;
  if (bannerCode === 'af-banner-persepolis-storm') return 'persepolis_storm';
  if (bannerCode === 'af-banner-isfahan-night') return 'isfahan_night';
  if (bannerCode === 'af-banner-damavand-snow') return 'damavand_snow';
  if (bannerCode === 'af-banner-shiraz-petals') return 'shiraz_petals';
  return null;
}
