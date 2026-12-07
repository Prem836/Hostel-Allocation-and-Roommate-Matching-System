'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Check, Clock } from 'lucide-react';

export type StepperState = 'completed' | 'active' | 'alert' | 'waitlisted' | 'upcoming';

export interface StepperItem {
  num: number;
  title: string;
  desc: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  state: StepperState;
}

export interface StepperProps {
  steps: StepperItem[];
}

export function Stepper({ steps }: StepperProps) {
  const shouldReduceMotion = useReducedMotion();

  const lastCompletedIndex = steps.reduce(
    (acc, s, idx) => (s.state === 'completed' ? idx : acc),
    -1
  );
  const activeIndex = steps.findIndex(
    (s) => s.state === 'active' || s.state === 'waitlisted' || s.state === 'alert'
  );
  const furthestStep = Math.max(0, activeIndex >= 0 ? activeIndex : lastCompletedIndex);
  const segmentCount = Math.max(1, steps.length - 1);
  const progressPct = Math.min(100, Math.max(0, (furthestStep / segmentCount) * 100));

  const getCircleClass = (state: StepperState) => {
    switch (state) {
      case 'completed':
        return 'bg-pill-active text-pill-active-text border-border/50 shadow-sm';
      case 'active':
        return 'bg-surface/85 text-text border-text/60 shadow-pill-soft';
      case 'alert':
        return 'bg-danger text-white border-danger/60';
      case 'waitlisted':
        return 'bg-warning text-white border-warning/60';
      default:
        return 'bg-surface/45 text-muted border-border/25';
    }
  };

  const renderNodeIcon = (step: StepperItem) => {
    if (step.state === 'completed') {
      return <Check className="w-4 h-4 stroke-[2.5]" />;
    }
    if (step.state === 'active') {
      return <Clock className="w-4 h-4" />;
    }
    if (step.state === 'alert') {
      return <AlertTriangle className="w-4 h-4" />;
    }
    return step.icon;
  };

  return (
    <div className="w-full">
      {/* Desktop / Tablet horizontal circle-and-line stepper matching reference */}
      <div className="hidden md:block">
        <div className="relative flex items-start justify-between">
          {/* Connecting baseline spanning between circle centers */}
          <div
            className="absolute top-5 left-[12.5%] right-[12.5%] h-[2px] bg-border/20 rounded-full overflow-hidden"
            aria-hidden="true"
          >
            <motion.div
              initial={shouldReduceMotion ? { width: `${progressPct}%` } : { width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.4, ease: 'easeOut' }}
              className="h-full bg-text/80 rounded-full"
            />
          </div>

          {steps.map((step, idx) => (
            <motion.div
              key={step.title}
              initial={shouldReduceMotion ? undefined : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: shouldReduceMotion ? 0 : idx * 0.05 }}
              className="relative z-10 w-1/4 px-2 flex flex-col items-center text-center"
            >
              <div className="relative">
                {step.state === 'active' && !shouldReduceMotion && (
                  <span
                    className="absolute -inset-1.5 rounded-full border border-text/40 animate-ping opacity-55"
                    aria-hidden="true"
                  />
                )}
                <div
                  className={`relative w-10 h-10 rounded-full border-2 flex items-center justify-center transition-colors ${getCircleClass(
                    step.state
                  )}`}
                >
                  {renderNodeIcon(step)}
                </div>
              </div>

              <p
                className={`mt-3 text-sm font-bold tracking-tight ${
                  step.state === 'upcoming' ? 'text-muted' : 'text-text'
                }`}
              >
                {step.num}. {step.title}
              </p>
              <p className="mt-1 text-xs text-muted leading-snug max-w-[180px]">{step.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Mobile vertical stepped list (360px friendly) */}
      <div className="md:hidden space-y-3">
        {steps.map((step, idx) => (
          <div key={step.title} className="relative flex items-start gap-3">
            {idx < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={`absolute left-[18px] top-10 bottom-[-12px] w-[2px] ${
                  step.state === 'completed' ? 'bg-text/60' : 'bg-border/20'
                }`}
              />
            )}
            <div className="relative shrink-0">
              {step.state === 'active' && !shouldReduceMotion && (
                <span
                  className="absolute -inset-1 rounded-full border border-text/40 animate-ping opacity-50"
                  aria-hidden="true"
                />
              )}
              <div
                className={`relative w-9 h-9 rounded-full border-2 flex items-center justify-center ${getCircleClass(
                  step.state
                )}`}
              >
                {renderNodeIcon(step)}
              </div>
            </div>
            <div className="pt-0.5 pb-1 min-w-0">
              <p className="text-xs font-bold text-text">
                {step.num}. {step.title}
              </p>
              <p className="text-[11px] text-muted mt-0.5 leading-snug">{step.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
