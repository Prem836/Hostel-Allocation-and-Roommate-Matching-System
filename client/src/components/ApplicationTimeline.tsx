'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
  ClipboardCheck,
  ShieldCheck,
  Sliders,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building,
  Hourglass,
  XCircle,
} from 'lucide-react';
import { getStatusMeta } from '@/lib/statusConstants';

export interface ApplicationTimelineProps {
  application?: {
    status?: string;
    ineligibilityReasons?: string[];
    submittedAt?: string | Date;
  } | null;
  cycle?: {
    status?: string;
    title?: string;
  } | null;
  className?: string;
}

type StepState = 'completed' | 'in_progress' | 'alert' | 'waitlisted' | 'upcoming';

export default function ApplicationTimeline({
  application,
  cycle,
  className = '',
}: ApplicationTimelineProps) {
  const appStatus = application?.status || 'NOT_SUBMITTED';
  const cycleStatus = cycle?.status || 'OPEN';
  const statusMeta = getStatusMeta(application?.status);

  let step1State: StepState = 'upcoming';
  let step2State: StepState = 'upcoming';
  let step3State: StepState = 'upcoming';
  let step4State: StepState = 'upcoming';

  if (!application) {
    step1State = 'in_progress';
  } else if (appStatus === 'WITHDRAWN' || appStatus === 'REJECTED') {
    step1State = 'completed';
    step2State = appStatus === 'REJECTED' ? 'alert' : 'upcoming';
    step3State = 'upcoming';
    step4State = 'alert';
  } else {
    // Step 1: Submitted
    step1State = 'completed';

    // Step 2: Eligibility
    if (appStatus === 'INELIGIBLE') {
      step2State = 'alert';
    } else if (appStatus === 'UNDER_REVIEW' || appStatus === 'SUBMITTED') {
      step2State = 'in_progress';
    } else {
      step2State = 'completed';
    }

    // Step 3: Allocation
    if (cycleStatus === 'PUBLISHED' || appStatus === 'ALLOCATED' || appStatus === 'WAITLISTED') {
      step3State = 'completed';
    } else if (cycleStatus === 'REVIEW' || cycleStatus === 'PROCESSING' || step2State === 'completed') {
      step3State = cycleStatus === 'REVIEW' || cycleStatus === 'PROCESSING' ? 'in_progress' : 'upcoming';
    }

    // Step 4: Published
    if (appStatus === 'ALLOCATED') {
      step4State = 'completed';
    } else if (appStatus === 'WAITLISTED') {
      step4State = 'waitlisted';
    } else if (cycleStatus === 'REVIEW' || cycleStatus === 'PROCESSING') {
      step4State = 'in_progress';
    } else {
      step4State = 'upcoming';
    }
  }

  const steps = [
    {
      num: 1,
      title: 'Submitted',
      desc: application ? 'Application recorded' : 'Submit academic & residence form',
      icon: ClipboardCheck,
      state: step1State,
    },
    {
      num: 2,
      title: 'Eligibility',
      desc:
        appStatus === 'INELIGIBLE'
          ? 'Criteria check failed'
          : appStatus === 'UNDER_REVIEW'
          ? 'Manual staff review in progress'
          : step2State === 'completed'
          ? 'Policy clearance verified'
          : 'Evaluating eligibility rules',
      icon: ShieldCheck,
      state: step2State,
    },
    {
      num: 3,
      title: 'Allocation',
      desc:
        step3State === 'completed'
          ? 'Draft finalized & approved'
          : step3State === 'in_progress'
          ? 'Allocation matching & review'
          : 'Pending allocation run',
      icon: Sliders,
      state: step3State,
    },
    {
      num: 4,
      title: 'Published',
      desc:
        appStatus === 'ALLOCATED'
          ? 'Room confirmed & published'
          : appStatus === 'WAITLISTED'
          ? 'Waitlist rank published'
          : appStatus === 'WITHDRAWN'
          ? 'Application withdrawn'
          : appStatus === 'REJECTED'
          ? 'Application rejected'
          : 'Awaiting final publication',
      icon: appStatus === 'WITHDRAWN' || appStatus === 'REJECTED' ? XCircle : Building,
      state: step4State,
    },
  ];

  const getStatusBadge = (state: StepState) => {
    switch (state) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F2DD] text-[#1e3831] border border-[#88BDA4]">
            <CheckCircle2 className="w-3 h-3 text-[#659287]" />
            Done
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
            <Clock className="w-3 h-3 text-amber-600 animate-pulse" />
            Active
          </span>
        );
      case 'alert':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-300">
            <AlertTriangle className="w-3 h-3 text-rose-600" />
            {appStatus === 'WITHDRAWN' ? 'Closed' : 'Action'}
          </span>
        );
      case 'waitlisted':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-300">
            <Hourglass className="w-3 h-3 text-indigo-600" />
            Waitlist
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-50 text-gray-500 border border-gray-200">
            Pending
          </span>
        );
    }
  };

  const getIconWrapper = (state: StepState) => {
    switch (state) {
      case 'completed':
        return 'bg-[#659287] text-white border-[#527a70] shadow-xs';
      case 'in_progress':
        return 'bg-amber-100 text-amber-700 border-amber-300 ring-2 ring-amber-200';
      case 'alert':
        return 'bg-rose-100 text-rose-700 border-rose-300';
      case 'waitlisted':
        return 'bg-indigo-100 text-indigo-700 border-indigo-300';
      default:
        return 'bg-white text-gray-400 border-gray-200';
    }
  };

  return (
    <div className={`bg-white rounded-3xl border border-[#B1D3B9]/80 shadow-xs p-5 sm:p-7 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-5 border-b border-[#B1D3B9]/40 mb-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#659287]">
            Application Progress Stepper
          </span>
          <h3 className="text-base font-extrabold text-[#1e3831] mt-0.5">
            Submitted → Eligibility → Allocation → Published
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {application?.status && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${statusMeta.badgeClass}`}
            >
              <span className={`w-2 h-2 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
          )}
          {cycle?.title && (
            <span className="text-xs px-3 py-1 rounded-full bg-[#E6F2DD] text-[#1e3831] font-semibold border border-[#B1D3B9]">
              {cycle.title}
            </span>
          )}
        </div>
      </div>

      {/* Stepper Chain */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          return (
            <motion.div
              key={step.title}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06, duration: 0.3 }}
              className={`relative rounded-2xl p-4 border transition-all ${
                step.state === 'in_progress'
                  ? 'bg-amber-50/40 border-amber-300 shadow-xs ring-1 ring-amber-200/70'
                  : step.state === 'completed'
                  ? 'bg-[#E6F2DD]/30 border-[#B1D3B9]'
                  : step.state === 'alert'
                  ? 'bg-rose-50/40 border-rose-200'
                  : step.state === 'waitlisted'
                  ? 'bg-indigo-50/40 border-indigo-200'
                  : 'bg-white border-gray-100'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center font-bold text-xs ${getIconWrapper(
                    step.state
                  )}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                {getStatusBadge(step.state)}
              </div>

              <div>
                <p className="text-xs font-bold text-[#1e3831]">
                  {step.num}. {step.title}
                </p>
                <p className="text-[11px] text-[#3f5c53] mt-1 leading-snug">{step.desc}</p>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Ineligibility Reason Note */}
      {application?.ineligibilityReasons && application.ineligibilityReasons.length > 0 && (
        <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>
            <strong>Eligibility Notice:</strong> {application.ineligibilityReasons.join('; ')}
          </span>
        </div>
      )}
    </div>
  );
}
