'use client';

import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion';

export interface CardProps extends HTMLMotionProps<'div'> {
  hoverLift?: boolean;
  strong?: boolean;
  children: React.ReactNode;
}

export function Card({
  hoverLift = false,
  strong = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      whileHover={
        hoverLift && !shouldReduceMotion
          ? { y: -3, transition: { duration: 0.2, ease: 'easeOut' } }
          : undefined
      }
      className={`${strong ? 'glass-strong' : 'glass-panel'} transition-all ${
        hoverLift ? 'hover:shadow-glass-hover hover:border-border/35' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
