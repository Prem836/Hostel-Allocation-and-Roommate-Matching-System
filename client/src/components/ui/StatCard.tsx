'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';

export interface StatCardProps {
  label: string;
  value: number | string;
  suffix?: string;
  sub?: string;
  icon?: React.ReactNode;
  delay?: number;
  className?: string;
}

export function StatCard({
  label,
  value,
  suffix = '',
  sub,
  icon,
  delay = 0,
  className = '',
}: StatCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true, margin: '-20px' });
  const shouldReduceMotion = useReducedMotion();

  const isNumeric = typeof value === 'number' && Number.isFinite(value);
  const [displayNum, setDisplayNum] = useState<number>(isNumeric ? value : 0);

  useEffect(() => {
    if (!isNumeric) return;
    if (shouldReduceMotion || !inView) {
      setDisplayNum(value);
      return;
    }

    const durationMs = 650;
    const start = performance.now();
    const isFloat = !Number.isInteger(value);
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = value * eased;
      setDisplayNum(isFloat ? Number(current.toFixed(1)) : Math.round(current));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    setDisplayNum(0);
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, isNumeric, inView, shouldReduceMotion]);

  const renderedValue = isNumeric ? `${displayNum}${suffix}` : `${value}${suffix}`;

  return (
    <motion.div
      ref={ref}
      initial={shouldReduceMotion ? undefined : { opacity: 0, y: 12 }}
      animate={inView || shouldReduceMotion ? { opacity: 1, y: 0 } : undefined}
      whileHover={shouldReduceMotion ? undefined : { y: -3 }}
      transition={{ duration: 0.3, delay, ease: 'easeOut' }}
      className={`glass-panel p-5 hover:border-border/35 hover:shadow-glass-hover transition-all ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
        {icon && (
          <div className="w-8 h-8 rounded-xl bg-surface-elevated/75 border border-border/20 text-text flex items-center justify-center shrink-0">
            {icon}
          </div>
        )}
      </div>
      <p className="text-2xl sm:text-3xl font-extrabold text-text mt-2 tracking-tight">
        {renderedValue}
      </p>
      {sub && <p className="text-xs text-muted mt-1 truncate">{sub}</p>}
    </motion.div>
  );
}
