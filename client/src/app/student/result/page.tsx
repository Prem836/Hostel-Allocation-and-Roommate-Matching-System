'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  FileDown,
  Check,
  Home,
  ShieldCheck,
  Clock,
  Lock,
  Printer,
  Hourglass,
  ArrowRight,
  Calendar,
  ChevronDown,
  Info,
  MapPin,
  AlertTriangle,
} from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import ApplicationTimeline from '@/components/ApplicationTimeline';
import CompatibilityBreakdownCard, { type RoommateInfo } from '@/components/CompatibilityBreakdownCard';
import AllotmentSlipModal from '@/components/AllotmentSlipModal';
import {
  Button,
  Card,
  EmptyState,
  Skeleton,
  StatCardSkeleton,
} from '@/components/ui';

interface CycleRecord {
  _id: string;
  title: string;
  status: string;
  academicYear?: string;
}

interface AllotmentResult {
  status: 'ALLOCATED' | 'WAITLISTED' | 'NOT_APPLIED_OR_INELIGIBLE' | string;
  publishedAt: string;
  verificationCode?: string;
  waitlistRank?: number;
  waitlistStatus?: string;
  roommates?: RoommateInfo[];
  compatibilityBreakdown?: {
    sleepSchedule?: number;
    studyHabit?: number;
    cleanliness?: number;
    noiseTolerance?: number;
    smokingTolerance?: number;
  } | null;
  assignment?: {
    _id: string;
    matchScore: number;
    studentId?: {
      fullName?: string;
      registrationNumber?: string;
      email?: string;
      department?: string;
    };
    hostelId?: {
      name?: string;
      code?: string;
      gender?: string;
    };
    roomId?: {
      roomNumber?: string;
      floor?: number;
      roomType?: string;
      isAccessible?: boolean;
    };
    bedId?: {
      bedLabel?: string;
    };
  };
}

export default function StudentResultPage() {
  const { user, isHydrated } = useAuthStore();
  const shouldReduceMotion = useReducedMotion();
  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [slipModalOpen, setSlipModalOpen] = useState(false);
  const [thumbError, setThumbError] = useState(false);

  const { data: cycles } = useQuery<CycleRecord[]>({
    queryKey: ['cycles-all'],
    queryFn: async () => {
      const list = (await api.get('/cycles')).data.data as CycleRecord[];
      if (list.length > 0 && !selectedCycleId) {
        const pub = list.find((c) => c.status === 'PUBLISHED') || list[0];
        setSelectedCycleId(pub._id);
      }
      return list;
    },
  });

  const activeCycle = cycles?.find((c) => c._id === selectedCycleId) || cycles?.[0];
  const isPublished = activeCycle?.status === 'PUBLISHED';

  const { data: myApp } = useQuery<{ status?: string; submittedAt?: string } | null>({
    queryKey: ['my-application', selectedCycleId, user?._id],
    queryFn: async () => {
      const res = await api.get(`/cycles/${selectedCycleId}/my-application`);
      return res.data.data as { status?: string; submittedAt?: string } | null;
    },
    enabled: !!selectedCycleId && !!user && user.role === 'STUDENT' && !isPublished,
  });

  const { data: result, isLoading, error } = useQuery<AllotmentResult>({
    queryKey: ['my-result', selectedCycleId, user?._id],
    queryFn: async () => {
      const res = await api.get(`/publication/cycles/${selectedCycleId}/my-result`);
      return res.data.data as AllotmentResult;
    },
    enabled: !!selectedCycleId && !!user && user.role === 'STUDENT' && isPublished,
    retry: false,
  });

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const res = await api.get(`/publication/cycles/${selectedCycleId}/my-letter`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `hostel-allotment-slip-${selectedCycleId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert(getErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  if (!isHydrated) {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-5">
        <Skeleton className="h-12 w-72 rounded-xl" />
        <Skeleton className="h-44 w-full rounded-glass" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16">
        <Card strong className="p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-surface-elevated/80 border border-border/20 text-text flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-text">Sign in to View Allotment Result</h1>
          <p className="text-xs text-muted">
            Log in with your university account to verify your room assignment and download your official allotment slip.
          </p>
          <div className="pt-2">
            <Link
              href="/auth"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-pill bg-primary text-primary-text border border-border/25 text-sm font-bold shadow-pill-soft hover:opacity-90 transition"
            >
              Sign In with Campus ID
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const isConfirmedAllocated = isPublished && result?.status === 'ALLOCATED' && Boolean(result.assignment);
  const isPublishedWaitlist = isPublished && result?.status === 'WAITLISTED';
  const isPublishedIneligible = isPublished && result?.status === 'NOT_APPLIED_OR_INELIGIBLE';

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-5">
      {/* Header matching reference screenshot */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="glass-pill inline-flex items-center px-3.5 py-1 text-[11px] font-semibold text-text/90">
            Official Residence Notice
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-text tracking-tight">
            Room Allotment Status
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            Track your room allotment progress and check your current status.
          </p>
        </div>

        {/* Cycle Selector Pill */}
        <div className="glass-pill relative inline-flex items-center px-3.5 py-2 gap-2 self-start md:self-auto max-w-full">
          <Calendar className="w-4 h-4 text-muted shrink-0" />
          <select
            aria-label="Select allotment cycle"
            value={selectedCycleId}
            onChange={(e) => setSelectedCycleId(e.target.value)}
            className="appearance-none bg-transparent pr-6 text-xs font-semibold text-text focus:outline-none cursor-pointer max-w-[240px] truncate"
          >
            {cycles?.map((c) => (
              <option key={c._id} value={c._id} className="bg-surface text-text">
                {c.title} ({c.status})
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-muted pointer-events-none shrink-0 -ml-5" />
        </div>
      </div>

      {/* Application Progress Stepper */}
      <ApplicationTimeline application={isPublished ? result : myApp} cycle={activeCycle} />

      {/* Derived Status Banner & Details */}
      {isLoading ? (
        <div className="space-y-4">
          <StatCardSkeleton />
          <Card className="p-6 space-y-3">
            <Skeleton className="h-6 w-56" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Skeleton className="h-24 w-full rounded-2xl" />
              <Skeleton className="h-24 w-full rounded-2xl" />
            </div>
          </Card>
        </div>
      ) : error || !isPublished ? (
        <Card className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-surface-elevated/80 border border-border/25 text-text flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-text">Results Pending Publication</h2>
              <p className="text-xs text-muted mt-0.5">
                {error
                  ? getErrorMessage(error)
                  : 'Allocations for this cycle have not been officially published yet. Check back after final announcement.'}
              </p>
            </div>
          </div>

          <Link
            href="/student/status"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-pill bg-surface/55 border border-border/25 text-xs font-semibold text-text hover:bg-surface/80 transition shrink-0 self-start sm:self-auto"
          >
            Track Application History <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Card>
      ) : isConfirmedAllocated && result?.assignment ? (
        <motion.div
          initial={shouldReduceMotion ? undefined : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="space-y-5"
        >
          {/* Confirmation Banner Card */}
          <Card className="p-4 sm:px-6 sm:py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <motion.div
                initial={shouldReduceMotion ? undefined : { scale: 0.7 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="w-11 h-11 rounded-full bg-pill-active border-2 border-border/40 text-pill-active-text flex items-center justify-center shrink-0"
              >
                <Check className="w-5 h-5 stroke-[2.5]" />
              </motion.div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-text leading-snug">
                  Hostel Room Confirmed &amp; Allotted
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Officially confirmed on {new Date(result.publishedAt).toLocaleDateString()}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSlipModalOpen(true)}
              >
                <Printer className="w-3.5 h-3.5" />
                Preview &amp; Print Official Slip
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleDownloadPdf}
                loading={downloading}
              >
                <FileDown className="w-3.5 h-3.5" />
                {downloading ? 'Preparing PDF...' : 'Download PDF Slip'}
              </Button>
            </div>
          </Card>

          {/* Your Allotment Details Card (only shown when published + allocated) */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-text">
              <Info className="w-4 h-4 text-text shrink-0" />
              Your Allotment Details
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              {/* Left: Thumbnail + Hostel / Room / Location */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
                <div className="relative w-full sm:w-44 h-24 rounded-2xl overflow-hidden border border-border/20 bg-surface-elevated/70 shrink-0">
                  {!thumbError ? (
                    <Image
                      src="/images/campus-bg-mobile.webp"
                      alt={result.assignment.hostelId?.name || 'Hostel Residence'}
                      fill
                      sizes="176px"
                      onError={() => setThumbError(true)}
                      className="object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-full"
                      style={{ background: 'var(--photo-fallback-bg)' }}
                    />
                  )}
                </div>

                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-muted font-medium">Allotted Hostel</p>
                  <p className="text-base sm:text-lg font-extrabold text-text leading-tight truncate">
                    {result.assignment.hostelId?.name} ({result.assignment.hostelId?.code})
                  </p>
                  <p className="text-xs text-muted flex items-center gap-1.5 flex-wrap pt-0.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Floor {result.assignment.roomId?.floor} &middot; Room{' '}
                      {result.assignment.roomId?.roomNumber} &middot; Bed{' '}
                      {result.assignment.bedId?.bedLabel} ({result.assignment.roomId?.roomType})
                    </span>
                  </p>
                </div>
              </div>

              {/* Right: Roommate Harmony Score + Verification Reference */}
              <div className="space-y-4 md:border-l border-border/15 md:pl-8">
                <div className="flex items-start gap-3">
                  <Home className="w-5 h-5 text-text shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-muted font-medium">Roommate Harmony Score</p>
                    <p className="text-sm sm:text-base font-extrabold text-text mt-0.5">
                      {result.assignment.matchScore}% Living Compatibility
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-text shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-muted font-medium">
                      Allotment Verification Reference
                    </p>
                    <p className="text-sm sm:text-base font-mono font-bold text-text mt-0.5">
                      {result.verificationCode || result.assignment._id}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          <CompatibilityBreakdownCard
            matchScore={result.assignment.matchScore}
            roomType={result.assignment.roomId?.roomType}
            roommates={result.roommates}
            compatibilityBreakdown={result.compatibilityBreakdown}
          />

          <AllotmentSlipModal
            isOpen={slipModalOpen}
            onClose={() => setSlipModalOpen(false)}
            onDownloadPdf={handleDownloadPdf}
            downloading={downloading}
            result={{
              publishedAt: result.publishedAt,
              verificationCode: result.verificationCode,
              assignment: result.assignment,
              roommates: result.roommates,
            }}
            cycleTitle={activeCycle?.title}
            academicYear={activeCycle?.academicYear}
          />
        </motion.div>
      ) : isPublishedWaitlist ? (
        <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-warning/35">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-full bg-warning/15 border border-warning/35 text-warning flex items-center justify-center shrink-0">
              <Hourglass className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-bold text-text">
                Waitlisted {result?.waitlistRank ? `— Queue Position #${result.waitlistRank}` : ''}
              </h2>
              <p className="text-xs text-muted leading-relaxed">
                You are on the verified waiting list ({result?.waitlistStatus || 'ACTIVE'}). As vacancies open up, wardens promote waitlisted students in merit order.
              </p>
            </div>
          </div>
        </Card>
      ) : isPublishedIneligible ? (
        <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-danger/35">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-full bg-danger/15 border border-danger/35 text-danger flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-bold text-text">
                Not Allotted / Eligibility Action Needed
              </h2>
              <p className="text-xs text-muted leading-relaxed">
                No room assignment was published for your account in this cycle. Check your eligibility details and status audit log for exact next steps.
              </p>
            </div>
          </div>

          <Link
            href="/student/status"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-pill bg-primary text-primary-text border border-border/25 text-xs font-bold shrink-0 self-start sm:self-auto"
          >
            View Application Status <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Card>
      ) : (
        <EmptyState
          icon={<Clock className="w-6 h-6" />}
          title="No Allotment Found"
          description="No active application or published allocation was found for this round. Please submit an application during an open window."
          action={
            <Link
              href="/student/apply"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-pill bg-primary text-primary-text border border-border/25 text-xs font-bold"
            >
              Go to Application Portal
            </Link>
          }
        />
      )}
    </main>
  );
}
