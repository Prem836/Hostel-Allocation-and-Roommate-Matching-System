'use client';

import React from 'react';
import { motion } from 'framer-motion';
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

function getHarmonyBadge(score: number) {
  if (score >= 85) return { text: 'Excellent Match', cls: 'bg-[#E6F2DD] text-[#1e3831] border-[#88BDA4]' };
  if (score >= 70) return { text: 'Strong Match', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  return { text: 'Balanced Match', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
}

export default function CompatibilityBreakdownCard({
  matchScore,
  roomType,
  roommates = [],
  compatibilityBreakdown,
}: CompatibilityBreakdownProps) {
  const badge = getHarmonyBadge(matchScore);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1, duration: 0.4 }}
      className="bg-white rounded-3xl border border-[#B1D3B9] shadow-xs p-6 sm:p-8 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#B1D3B9]/50">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#E6F2DD] text-[#659287] border border-[#B1D3B9] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#659287]">
              Why You Were Matched
            </span>
            <h3 className="text-lg font-extrabold text-[#1e3831]">
              Roommate Compatibility Breakdown
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <span className={`px-3 py-1 rounded-full text-xs font-bold border ${badge.cls}`}>
            {badge.text}
          </span>
          <div className="px-4 py-2 rounded-2xl bg-[#1e3831] text-white text-center">
            <p className="text-lg font-extrabold leading-none">{matchScore}%</p>
            <p className="text-[9px] uppercase tracking-wider text-[#B1D3B9] mt-0.5">Overall Fit</p>
          </div>
        </div>
      </div>

      {/* Roommate Directory Chips */}
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#659287] mb-3 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          Assigned Roommates ({roommates.length})
        </p>

        {roommates.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#f7faf5] border border-[#B1D3B9]/60 text-xs text-[#3f5c53]">
            {roomType === 'SINGLE'
              ? 'You have been allotted a Private Single Room based on your preferences and priority ranking.'
              : 'No co-occupants are currently assigned to the remaining beds in this room for this round.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {roommates.map((rm, idx) => (
              <div
                key={`${rm.registrationNumber}-${idx}`}
                className="p-3.5 rounded-2xl bg-[#E6F2DD]/35 border border-[#B1D3B9] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#659287] text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {rm.fullName
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1e3831] truncate">{rm.fullName}</p>
                    <p className="text-[11px] text-[#3f5c53] truncate">
                      {rm.registrationNumber}
                      {rm.department ? ` · ${rm.department}` : ''}
                    </p>
                  </div>
                </div>
                {rm.bedLabel && (
                  <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#B1D3B9] text-[11px] font-bold text-[#1e3831]">
                    <Bed className="w-3 h-3 text-[#659287]" />
                    Bed {rm.bedLabel}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Trait Similarity Bars */}
      {compatibilityBreakdown && roommates.length > 0 && (
        <div className="space-y-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#659287]">
            Lifestyle Factor Alignment
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DIMENSIONS.map((dim, i) => {
              const Icon = dim.icon;
              const pct = Math.min(100, Math.max(0, compatibilityBreakdown[dim.key] ?? 80));
              return (
                <div
                  key={dim.key}
                  className="p-3.5 rounded-2xl border border-[#B1D3B9]/70 bg-[#f7faf5]/60 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="w-4 h-4 text-[#659287] shrink-0" />
                      <span className="text-xs font-bold text-[#1e3831] truncate">{dim.label}</span>
                    </div>
                    <span className="text-xs font-extrabold text-[#1e3831] shrink-0">{pct}%</span>
                  </div>

                  <div className="h-2 w-full rounded-full bg-[#E6F2DD] overflow-hidden border border-[#B1D3B9]/40">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, delay: 0.15 + i * 0.06, ease: 'easeOut' }}
                      className={`h-full rounded-full ${
                        pct >= 80 ? 'bg-[#659287]' : pct >= 60 ? 'bg-[#88BDA4]' : 'bg-amber-400'
                      }`}
                    />
                  </div>
                  <p className="text-[10px] text-[#3f5c53]">{dim.hint}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* DPDP Privacy Guarantee Footer */}
      <div className="pt-4 border-t border-[#B1D3B9]/40 flex items-center gap-2 text-[11px] text-[#3f5c53]">
        <Lock className="w-3.5 h-3.5 text-[#659287] shrink-0" />
        <span>
          <strong>Privacy Protected (DPDP Act):</strong> Raw lifestyle questionnaire answers and personal notes are encrypted at rest and never disclosed to roommates. Only derived pairwise harmony scores are shown.
        </span>
      </div>
    </motion.div>
  );
}
