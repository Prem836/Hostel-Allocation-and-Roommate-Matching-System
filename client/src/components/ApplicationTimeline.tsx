'use client';

import React from 'react';
import {
  ClipboardCheck,
  ShieldCheck,
  Sliders,
  FileText,
  GraduationCap,
  XCircle,
} from 'lucide-react';
import { getStatusMeta } from '@/lib/statusConstants';
import { Card, Stepper, type StepperItem, type StepperState } from '@/components/ui';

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

export default function ApplicationTimeline({
  application,
  cycle,
  className = '',
}: ApplicationTimelineProps) {
  const appStatus = application?.status || 'NOT_SUBMITTED';
  const cycleStatus = cycle?.status || 'OPEN';
  const isPublished = cycleStatus === 'PUBLISHED';
  const statusMeta = getStatusMeta(application?.status);

  let step1State: StepperState = 'upcoming';
  let step2State: StepperState = 'upcoming';
  let step3State: StepperState = 'upcoming';
  let step4State: StepperState = 'upcoming';

  if (!application) {
    step1State = 'active';
  } else if (appStatus === 'WITHDRAWN' || appStatus === 'REJECTED') {
    step1State = 'completed';
    step2State = appStatus === 'REJECTED' ? 'alert' : 'upcoming';
    step3State = 'upcoming';
    step4State = 'alert';
  } else {
    step1State = 'completed';

    if (appStatus === 'INELIGIBLE') {
      step2State = 'alert';
    } else if (appStatus === 'UNDER_REVIEW' || appStatus === 'SUBMITTED') {
      step2State = 'active';
    } else {
      step2State = 'completed';
    }

    if (isPublished && (appStatus === 'ALLOCATED' || appStatus === 'WAITLISTED')) {
      step3State = 'completed';
    } else if (
      cycleStatus === 'REVIEW' ||
      cycleStatus === 'PROCESSING' ||
      cycleStatus === 'ALLOCATED' ||
      appStatus === 'ALLOCATED' ||
      appStatus === 'WAITLISTED'
    ) {
      step3State = 'active';
    } else if (appStatus === 'ELIGIBLE') {
      step3State = 'active';
    }

    if (isPublished && appStatus === 'ALLOCATED') {
      step4State = 'completed';
    } else if (isPublished && appStatus === 'WAITLISTED') {
      step4State = 'waitlisted';
    } else if (isPublished && appStatus === 'NOT_APPLIED_OR_INELIGIBLE') {
      step4State = 'alert';
    }
  }

  const steps: StepperItem[] = [
    {
      num: 1,
      title: 'Submitted',
      desc: application ? 'Application recorded' : 'Submit academic & residence form',
      icon: <ClipboardCheck className="w-4 h-4" />,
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
      icon: <ShieldCheck className="w-4 h-4" />,
      state: step2State,
    },
    {
      num: 3,
      title: 'Allocation',
      desc:
        step3State === 'completed'
          ? 'Draft finalized & approved'
          : step3State === 'active'
          ? 'Pending allocation run'
          : 'Awaiting allocation round',
      icon: <Sliders className="w-4 h-4" />,
      state: step3State,
    },
    {
      num: 4,
      title: 'Published',
      desc:
        isPublished && appStatus === 'ALLOCATED'
          ? 'Room confirmed & published'
          : isPublished && appStatus === 'WAITLISTED'
          ? 'Waitlist position published'
          : appStatus === 'WITHDRAWN'
          ? 'Application withdrawn'
          : appStatus === 'REJECTED'
          ? 'Application rejected'
          : 'Awaiting final publication',
      icon:
        appStatus === 'WITHDRAWN' || appStatus === 'REJECTED' ? (
          <XCircle className="w-4 h-4" />
        ) : (
          <FileText className="w-4 h-4" />
        ),
      state: step4State,
    },
  ];

  // Never show 'ALLOCATED' badge label to student prior to cycle publication
  const safeDisplayStatus =
    !isPublished && (appStatus === 'ALLOCATED' || appStatus === 'WAITLISTED')
      ? {
          label: 'Pending Publication',
          badgeClass: 'bg-warning/15 text-warning border-warning/35',
          dotClass: 'bg-warning',
        }
      : statusMeta;

  return (
    <Card className={`p-5 sm:p-7 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2.5">
          <GraduationCap className="w-5 h-5 text-text shrink-0" />
          <h2 className="text-sm font-bold text-text">Application Progress Stepper</h2>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-pill text-[11px] font-semibold border ${safeDisplayStatus.badgeClass}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${safeDisplayStatus.dotClass}`} />
          {safeDisplayStatus.label}
        </span>
      </div>

      <Stepper steps={steps} />
    </Card>
  );
}
