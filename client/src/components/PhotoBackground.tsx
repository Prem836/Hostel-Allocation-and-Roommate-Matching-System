'use client';

import React, { useState } from 'react';
import Image from 'next/image';

/**
 * TODO: To use your own university campus photograph, replace:
 *   - client/public/images/campus-bg.webp (1920px wide, < 250 KB)
 *   - client/public/images/campus-bg-mobile.webp (768px wide mobile variant)
 * If either image fails to load, this layer automatically falls back to a solid dark/light gradient.
 */
export function PhotoBackground() {
  const [desktopError, setDesktopError] = useState(false);
  const [mobileError, setMobileError] = useState(false);

  return (
    <div
      aria-hidden="true"
      className="no-print fixed inset-0 -z-10 pointer-events-none overflow-hidden select-none"
      style={{ background: 'var(--photo-fallback-bg)' }}
    >
      {/* Slowly zooming photographic layer (disabled automatically under prefers-reduced-motion) */}
      <div className="campus-zoom-layer absolute inset-0">
        {!desktopError && (
          <div className="hidden md:block relative w-full h-full">
            <Image
              src="/images/campus-bg.webp"
              alt="Campus residence hall architecture at dusk"
              fill
              priority
              quality={70}
              sizes="100vw"
              onError={() => setDesktopError(true)}
              className="object-cover object-center"
            />
          </div>
        )}
        {!mobileError && (
          <div className="block md:hidden relative w-full h-full">
            <Image
              src="/images/campus-bg-mobile.webp"
              alt="Campus residence hall architecture at dusk"
              fill
              priority
              quality={70}
              sizes="100vw"
              onError={() => setMobileError(true)}
              className="object-cover object-center"
            />
          </div>
        )}
      </div>

      {/* Theme-aware gradient scrim (darker toward bottom ~55-72% on dark mode for WCAG AA contrast) */}
      <div
        className="absolute inset-0"
        style={{ background: 'var(--photo-overlay)' }}
      />
    </div>
  );
}
