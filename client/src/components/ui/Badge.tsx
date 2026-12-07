'use client';

import React from 'react';

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral';

export interface BadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-surface/65 text-text border-border/20',
  primary: 'bg-surface-elevated/80 text-text border-border/25',
  accent: 'bg-cyan/15 text-cyan border-cyan/35',
  success: 'bg-success/15 text-success border-success/35',
  warning: 'bg-warning/15 text-warning border-warning/35',
  danger: 'bg-danger/15 text-danger border-danger/35',
  neutral: 'bg-muted/15 text-muted border-border/20',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-text',
  primary: 'bg-text',
  accent: 'bg-cyan',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  neutral: 'bg-muted',
};

export function Badge({
  variant = 'default',
  dot = false,
  className = '',
  children,
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-pill text-[11px] font-semibold border whitespace-nowrap ${BADGE_CLASSES[variant]} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${DOT_CLASSES[variant]}`} />}
      {children}
    </span>
  );
}
