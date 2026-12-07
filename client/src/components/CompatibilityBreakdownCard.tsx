'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Sparkles,
  Users,
  Moon,
  BookOpen,
  Sparkle,
  Volume2,
  ShieldCheck,
  Lock,
  Bed,
} from 'lucide-react';
import { Badge, Card } from '@/components/ui';

export interface RoommateInfo {
  fullName: string;
  registrationNumber: string;
  department?: string;
  yearOfStudy?: number;
  bedLabel?: string;
}

export interface CompatibilityBreakdownProps {
  matchScore: number;
  roomType?: string;
  roommates?: RoommateInfo[];
  compatibilityBreakdown?: {
    sleepSchedule?: number;
    studyHabit?: number;
    cleanliness?: number;
    noiseTolerance?: number;
    smokingTolerance?: number;
  } | null;
}

const DIMENSIONS = [
  {
    key: 'sleepSchedule' as const,
    label: 'Sleep Schedule Alignment',
    hint: 'Wake & lights-out timing similarity',
    icon: Moon,
  },
  {
    key: 'studyHabit' as const,
    label: 'Study Environment Harmony',
    hint: 'In-room quiet study vs library preference',
    icon: BookOpen,
  },
  {
    key: 'cleanliness' as const,
    label: 'Cleanliness & Tidy Standard',
    hint: 'Shared room upkeep alignment',
    icon: Sparkle,
  },
  {
    key: 'noiseTolerance' as const,
    label: 'Noise & Social Comfort',
    hint: 'Ambient sound & visitor comfort level',
    icon: Volume2,
  },
  {
    key: 'smokingTolerance' as const,
    label: 'Smoke-Free Policy Alignment',
    hint: 'Habitual lifestyle compatibility',
    icon: ShieldCheck,
  },
];

function getHarmonyBadge(score: number): { text: string; variant: 'success' | 'primary' | 'warning' } {
  if (score >= 85) return { text: 'Excellent Match', variant: 'success' };
  if (score >= 70) return { text: 'Strong Match', variant: 'primary' };
  return { text: 'Balanced Match', variant: 'warning' };
}

export default function CompatibilityBreakdownCard({
  matchScore,
  roomType,
  roommates = [],
  compatibilityBreakdown,
}: CompatibilityBreakdownProps) {
  const shouldReduceMotion = useReducedMotion();
  const badge = getHarmonyBadge(matchScore);

  return (
    <Card className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border/15">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-surface-elevated/80 text-text border border-border/20 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Why You Were Matched
            </span>
            <h3 className="text-lg font-extrabold text-text">Roommate Compatibility Breakdown</h3>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <Badge variant={badge.variant}>{badge.text}</Badge>
          <div className="px-4 py-2 rounded-2xl bg-pill-active text-pill-active-text border border-border/25 text-center">
            <p className="text-lg font-extrabold leading-none">{matchScore}%</p>
            <p className="text-[9px] uppercase tracking-wider opacity-85 mt-0.5">Overall Fit</p>
          </div>
        </div>
      </div>

      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-3 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          Assigned Roommates ({roommates.length})
        </p>

        {roommates.length === 0 ? (
          <div className="p-4 rounded-2xl bg-surface/50 border border-border/15 text-xs text-muted">
            {roomType === 'SINGLE'
              ? 'You have been assigned to a Single Occupancy room with private living space.'
              : 'Co-allottee roster details will appear once roommates are finalized.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {roommates.map((rm, idx) => (
              <div
                key={`${rm.registrationNumber}-${idx}`}
                className="p-3.5 rounded-2xl bg-surface/50 border border-border/15 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-pill-active text-pill-active-text border border-border/25 font-bold text-xs flex items-center justify-center shrink-0">
                    {rm.fullName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text truncate">{rm.fullName}</p>
                    <p className="text-[11px] text-muted truncate">
                      {rm.department || 'Campus Resident'}
                      {rm.yearOfStudy ? ` · Year ${rm.yearOfStudy}` : ''}
                    </p>
                  </div>
                </div>
                {rm.bedLabel && (
                  <Badge variant="default" className="shrink-0">
                    <Bed className="w-3 h-3" /> Bed {rm.bedLabel}
                  </Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {compatibilityBreakdown && (
        <div className="space-y-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Living-Habit Dimension Fit
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {DIMENSIONS.map((dim, idx) => {
              const Icon = dim.icon;
              const score = compatibilityBreakdown[dim.key] ?? matchScore;
              const barClass =
                score >= 85 ? 'bg-success' : score >= 70 ? 'bg-cyan' : 'bg-warning';

              return (
                <div
                  key={dim.key}
                  className="p-3.5 rounded-2xl bg-surface/45 border border-border/15 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-text flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 text-cyan shrink-0" />
                      {dim.label}
                    </span>
                    <span className="font-extrabold text-text">{Math.round(score)}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-elevated/70 overflow-hidden">
                    <motion.div
                      initial={shouldReduceMotion ? undefined : { width: 0 }}
                      whileInView={{ width: `${Math.min(100, Math.max(8, score))}%` }}
                      viewport={{ once: true }}
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.6,
                        delay: shouldReduceMotion ? 0 : idx * 0.05,
                        ease: 'easeOut',
                      }}
                      className={`h-full rounded-full ${barClass}`}
                      style={
                        shouldReduceMotion
                          ? { width: `${Math.min(100, Math.max(8, score))}%` }
                          : undefined
                      }
                    />
                  </div>
                  <p className="text-[10px] text-muted">{dim.hint}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="p-3.5 rounded-2xl bg-surface/45 border border-border/15 flex items-start gap-2.5 text-[11px] text-muted leading-relaxed">
        <Lock className="w-4 h-4 text-text shrink-0 mt-0.5" />
        <span>
          <strong className="text-text">Privacy Protected:</strong> Only aggregate alignment scores are displayed. Individual roommate questionnaire responses remain strictly confidential.
        </span>
      </div>
    </Card>
  );
}
