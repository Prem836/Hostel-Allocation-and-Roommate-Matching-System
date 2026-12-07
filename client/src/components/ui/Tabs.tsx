'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export interface TabOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export interface TabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  fullWidth?: boolean;
  className?: string;
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  fullWidth = false,
  className = '',
}: TabsProps<T>) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      className={`${
        fullWidth ? 'grid w-full' : 'inline-flex'
      } p-1 rounded-pill bg-surface/50 border border-border/20 gap-1 ${className}`}
      style={fullWidth ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`relative px-3.5 py-2 rounded-pill text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
              active ? 'text-pill-active-text' : 'text-muted hover:text-text'
            }`}
          >
            {active && (
              <motion.span
                layoutId={shouldReduceMotion ? undefined : layoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-pill bg-pill-active border border-border/25 shadow-sm"
              />
            )}
            {opt.icon && <span className="relative z-10 shrink-0">{opt.icon}</span>}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
