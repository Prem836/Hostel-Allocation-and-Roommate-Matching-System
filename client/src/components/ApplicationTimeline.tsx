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
} from 'lucide-react';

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

  // Determine the state of each of the 4 timeline stages
  let step1State: StepState = 'upcoming';
  let step2State: StepState = 'upcoming';
  let step3State: StepState = 'upcoming';
  let step4State: StepState = 'upcoming';

  if (!application) {
    step1State = 'in_progress';
  } else {
    // Stage 1: Intake & Submission
    step1State = 'completed';

    // Stage 2: Eligibility Check
    if (appStatus === 'INELIGIBLE') {
      step2State = 'alert';
    } else if (appStatus === 'ELIGIBLE' || appStatus === 'ALLOCATED' || appStatus === 'WAITLISTED') {
      step2State = 'completed';
    } else {
      step2State = 'in_progress';
    }

    // Stage 3: Board Review & Matching
    if (cycleStatus === 'PUBLISHED' || appStatus === 'ALLOCATED' || appStatus === 'WAITLISTED') {
      step3State = 'completed';
    } else if (cycleStatus === 'REVIEW' || cycleStatus === 'PROCESSING') {
      step3State = 'in_progress';
    } else if (step2State === 'completed') {
      step3State = 'upcoming';
    }

    // Stage 4: Allotment Notice
    if (appStatus === 'ALLOCATED' || (cycleStatus === 'PUBLISHED' && appStatus !== 'WAITLISTED' && appStatus !== 'INELIGIBLE')) {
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
      title: 'Application Intake',
      desc: application ? 'Submitted & recorded' : 'Preferences & academic intake',
      icon: ClipboardCheck,
      state: step1State,
    },
    {
      num: 2,
      title: 'Policy Clearance',
      desc:
        step2State === 'alert'
          ? 'Requires advisor review'
          : step2State === 'completed'
          ? 'Academic & fee clearance verified'
          : 'Evaluation underway',
      icon: ShieldCheck,
      state: step2State,
    },
    {
      num: 3,
      title: 'Review Board',
      desc:
        step3State === 'completed'
          ? 'Bed layout & pairing finalized'
          : step3State === 'in_progress'
          ? 'Matching algorithm & warden audit'
          : 'Pending cycle closing',
      icon: Sliders,
      state: step3State,
    },
    {
      num: 4,
      title: step4State === 'waitlisted' ? 'Waitlist Queue' : 'Room Allotment',
      desc:
        step4State === 'completed'
          ? 'Confirmed & slip available'
          : step4State === 'waitlisted'
          ? 'Ranked for vacancy promotion'
          : 'Awaiting official publish',
      icon: Building,
      state: step4State,
    },
  ];

  const getStatusBadge = (state: StepState) => {
    switch (state) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F2DD] text-[#1e3831] border border-[#88BDA4]">
            <CheckCircle2 className="w-3 h-3 text-[#659287]" />
            Cleared
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
            <Clock className="w-3 h-3 text-amber-600 animate-pulse" />
            In Review
          </span>
        );
      case 'alert':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-300">
            <AlertTriangle className="w-3 h-3 text-rose-600" />
            Action Req.
          </span>
        );
      case 'waitlisted':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-300">
            <Hourglass className="w-3 h-3 text-blue-600" />
            Waitlisted
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-50 text-gray-500 border border-gray-200">
            Upcoming
          </span>
        );
    }
  };

  const getIconWrapper = (state: StepState) => {
    switch (state) {
      case 'completed':
        return 'bg-[#659287] text-white border-[#527a70] shadow-xs';
      case 'in_progress':
        return 'bg-amber-100 text-amber-700 border-amber-300 ring-2 ring-amber-200 animate-pulse';
      case 'alert':
        return 'bg-rose-100 text-rose-700 border-rose-300';
      case 'waitlisted':
        return 'bg-blue-100 text-blue-700 border-blue-300';
      default:
        return 'bg-white text-gray-400 border-gray-200';
    }
  };

  return (
    <div className={`bg-white rounded-3xl border border-[#B1D3B9]/80 shadow-xs p-5 sm:p-7 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-5 border-b border-[#B1D3B9]/40 mb-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#659287]">
            Allocation Progress Tracker
          </span>
          <h3 className="text-base font-extrabold text-[#1e3831] mt-0.5">
            Your Residence Application Journey
          </h3>
        </div>
        {cycle?.title && (
          <span className="self-start sm:self-auto text-xs px-3 py-1 rounded-full bg-[#E6F2DD] text-[#1e3831] font-semibold border border-[#B1D3B9]">
            {cycle.title}
          </span>
        )}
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
              transition={{ delay: idx * 0.08, duration: 0.35 }}
              className={`relative rounded-2xl p-4 border transition-all ${
                step.state === 'in_progress'
                  ? 'bg-amber-50/40 border-amber-200 shadow-xs'
                  : step.state === 'completed'
                  ? 'bg-[#E6F2DD]/30 border-[#B1D3B9]'
                  : step.state === 'alert'
                  ? 'bg-rose-50/40 border-rose-200'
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
                <p className="text-xs font-bold text-[#1e3831]">{step.title}</p>
                <p className="text-[11px] text-[#3f5c53] mt-1 leading-snug">{step.desc}</p>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Ineligibility Reason Note */}
      {application?.ineligibilityReasons && application.ineligibilityReasons.length > 0 && (
        <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
          <span>
            <strong>Attention:</strong> {application.ineligibilityReasons.join('; ')}. Please visit the Student Residence Affairs desk if you believe this is in error.
          </span>
        </div>
      )}
    </div>
  );
}
