'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastProps {
  message: string | null;
  type?: ToastType;
  onDismiss?: () => void;
  autoDismissMs?: number;
  className?: string;
}

const TOAST_STYLES: Record<ToastType, string> = {
  success: 'bg-success/15 border-success/40 text-text',
  error: 'bg-danger/15 border-danger/40 text-text',
  warning: 'bg-warning/15 border-warning/40 text-text',
  info: 'bg-surface-elevated/85 border-border/25 text-text',
};

const TOAST_ICON: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 className="w-4 h-4 text-success shrink-0" />,
  error: <AlertCircle className="w-4 h-4 text-danger shrink-0" />,
  warning: <AlertCircle className="w-4 h-4 text-warning shrink-0" />,
  info: <Info className="w-4 h-4 text-cyan shrink-0" />,
};

export function Toast({
  message,
  type = 'info',
  onDismiss,
  autoDismissMs = 6000,
  className = '',
}: ToastProps) {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!message || !onDismiss || autoDismissMs <= 0) return;
    const timer = window.setTimeout(onDismiss, autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss, autoDismissMs]);

  return (
    <AnimatePresence>
      {message && (
        <motion.div
          role="status"
          initial={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 ${TOAST_STYLES[type]} ${className}`}
        >
          <div className="flex items-center gap-2.5">
            {TOAST_ICON[type]}
            <span>{message}</span>
          </div>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg text-muted hover:text-text hover:bg-surface/60 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
