'use client';

import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'outline' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-text border border-border/25 shadow-pill-soft hover:opacity-90',
  outline:
    'bg-surface/35 text-text border border-border/25 hover:bg-surface/55 hover:border-border/40',
  secondary:
    'bg-surface/40 text-text border border-border/25 hover:bg-surface/65 hover:border-border/40',
  ghost:
    'bg-transparent text-muted hover:text-text hover:bg-surface/40 border border-transparent',
  danger:
    'bg-danger/90 hover:bg-danger text-white border border-danger/40 shadow-sm',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-2 text-xs rounded-pill gap-1.5',
  md: 'px-4 py-2.5 text-xs sm:text-sm rounded-pill gap-2',
  lg: 'px-6 py-3 text-sm rounded-pill gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const shouldReduceMotion = useReducedMotion();
  const isDisabled = Boolean(disabled || loading);

  return (
    <motion.button
      whileHover={shouldReduceMotion || isDisabled ? undefined : { y: -1 }}
      whileTap={shouldReduceMotion || isDisabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-semibold whitespace-nowrap transition-all disabled:opacity-50 disabled:pointer-events-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </motion.button>
  );
}
