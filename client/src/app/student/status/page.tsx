'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Lock,
  Clock,
  Check,
  AlertTriangle,
  Hourglass,
  FileDown,
  ArrowRight,
  Bell,
  History,
  LogOut,
  RefreshCw,
  ShieldAlert,
  XCircle,
  Calendar,
  ChevronDown,
  Info,
  MapPin,
  Home,
  ShieldCheck,
  CheckCheck,
} from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import ApplicationTimeline from '@/components/ApplicationTimeline';
import { getStatusMeta } from '@/lib/statusConstants';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Skeleton,
  StatCardSkeleton,
  Textarea,
  Toast,
} from '@/components/ui';

interface CycleOption {
  _id: string;
  title: string;
  status: string;
}

interface StatusHistoryEntry {
  from?: string | null;
  to: string;
  source: string;
  reason: string;
  timestamp: string;
}

interface StudentApplicationDetail {
  _id: string;
  status: string;
  submittedAt: string;
  ineligibilityReasons?: string[];
  waitlistRank?: number;
  canWithdraw?: boolean;
  statusHistory?: StatusHistoryEntry[];
}

interface PublishedResultSummary {
  status: string;
  publishedAt: string;
  verificationCode?: string;
  waitlistRank?: number;
  assignment?: {
    _id: string;
    matchScore: number;
    hostelId?: { name?: string; code?: string };
    roomId?: { roomNumber?: string; floor?: number; roomType?: string };
    bedId?: { bedLabel?: string };
  };
}

interface NotificationRecord {
  _id: string;
  title: string;
  message: string;
  sentAt: string;
}

export default function StudentApplicationStatusPage() {
  const queryClient = useQueryClient();
  const { user, isHydrated } = useAuthStore();

  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [isTabVisible, setIsTabVisible] = useState(true);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [thumbError, setThumbError] = useState(false);

  useEffect(() => {
    const updateVisibility = () => {
      setIsTabVisible(document.visibilityState === 'visible');
    };
    updateVisibility();
    document.addEventListener('visibilitychange', updateVisibility);
    return () => document.removeEventListener('visibilitychange', updateVisibility);
  }, []);

  const pollInterval = isTabVisible ? 30_000 : false;

  const { data: cycles } = useQuery<CycleOption[]>({
    queryKey: ['cycles-all'],
    queryFn: async () => {
      const list = (await api.get('/cycles')).data.data as CycleOption[];
      if (list.length > 0 && !selectedCycleId) {
        const open = list.find((c) => c.status === 'OPEN') || list[0];
        setSelectedCycleId(open._id);
      }
      return list;
    },
    refetchInterval: pollInterval,
  });

  const {
    data: myApp,
    isLoading: isAppLoading,
    dataUpdatedAt,
    refetch: refetchApp,
  } = useQuery<StudentApplicationDetail | null>({
    queryKey: ['my-application', selectedCycleId, user?._id],
    queryFn: async () => {
      const res = await api.get(`/cycles/${selectedCycleId}/my-application`);
      return res.data.data as StudentApplicationDetail | null;
    },
    enabled: !!selectedCycleId && !!user && user.role === 'STUDENT',
    refetchInterval: pollInterval,
  });

  const activeCycle = cycles?.find((c) => c._id === selectedCycleId) || cycles?.[0];
  const isPublished = activeCycle?.status === 'PUBLISHED';

  const { data: publishedResult } = useQuery<PublishedResultSummary | null>({
    queryKey: ['my-result', selectedCycleId, user?._id],
    queryFn: async () => {
      const res = await api.get(`/publication/cycles/${selectedCycleId}/my-result`);
      return res.data.data as PublishedResultSummary;
    },
    enabled:
      Boolean(selectedCycleId) &&
      Boolean(user && user.role === 'STUDENT') &&
      Boolean(isPublished && myApp?.status === 'ALLOCATED'),
    retry: false,
  });

  const { data: notifications } = useQuery<NotificationRecord[]>({
    queryKey: ['my-notifications', user?._id],
    queryFn: async () => {
      const res = await api.get('/publication/notifications');
      return res.data.data as NotificationRecord[];
    },
    enabled: !!user,
    refetchInterval: pollInterval,
  });

  const markReadMutation = useMutation({
    mutationFn: (notificationId: string) =>
      api.patch(`/publication/notifications/${notificationId}/read`),
    onSuccess: (_data, notificationId) => {
      queryClient.setQueryData<NotificationRecord[]>(
        ['my-notifications', user?._id],
        (prev) => (prev ? prev.filter((item) => item._id !== notificationId) : [])
      );
      queryClient.invalidateQueries({ queryKey: ['my-notifications', user?._id] });
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.patch('/publication/notifications/read-all'),
    onSuccess: () => {
      queryClient.setQueryData<NotificationRecord[]>(['my-notifications', user?._id], []);
      queryClient.invalidateQueries({ queryKey: ['my-notifications', user?._id] });
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const withdrawMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/cycles/${selectedCycleId}/my-application/withdraw`, {
        reason: withdrawReason.trim() || undefined,
      });
      return res.data.data;
    },
    onSuccess: () => {
      setWithdrawModalOpen(false);
      setWithdrawReason('');
      setBanner({ type: 'success', text: 'Your hostel application has been withdrawn.' });
      queryClient.invalidateQueries({ queryKey: ['my-application'] });
      queryClient.invalidateQueries({ queryKey: ['my-notifications'] });
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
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
      setBanner({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setDownloadingPdf(false);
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
          <h1 className="text-xl font-extrabold text-text">Sign in to Track Application Status</h1>
          <p className="text-sm text-muted">
            Log in with your student credentials to view live application updates, audit history, and allotment notices.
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

  if (user.role !== 'STUDENT') {
    return (
      <main className="max-w-xl mx-auto px-4 py-16">
        <Card strong className="p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-surface-elevated/80 border border-border/20 text-text flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-text">Student Status Tracker</h1>
          <p className="text-sm text-muted">
            Staff members review and manage all student application statuses in the Warden Applications Desk.
          </p>
          <div className="pt-2">
            <Link
              href="/warden/applications"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-pill bg-primary text-primary-text border border-border/25 text-sm font-bold shadow-pill-soft hover:opacity-90 transition"
            >
              Open Staff Applications Desk
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const rawStatus = myApp?.status;
  // Guarantee 'allocated' or 'waitlisted' banner is never exposed before cycle publication
  const effectiveStatus =
    !isPublished && (rawStatus === 'ALLOCATED' || rawStatus === 'WAITLISTED')
      ? 'PENDING_PUBLICATION'
      : rawStatus;

  const historyList = [...(myApp?.statusHistory || [])].reverse();
  const displayMeta =
    effectiveStatus === 'PENDING_PUBLICATION'
      ? {
          label: 'Pending Publication',
          badgeClass: 'bg-warning/15 text-warning border-warning/35',
          dotClass: 'bg-warning',
        }
      : getStatusMeta(rawStatus);

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-5">
      {/* Header matching screenshot */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="glass-pill inline-flex items-center px-3.5 py-1 text-[11px] font-semibold text-text/90">
            Official Residence Notice
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-text tracking-tight">
            Room Allotment Status
          </h1>
          <p className="text-xs sm:text-sm text-muted flex flex-wrap items-center gap-2">
            <span>Track your room allotment progress and check your current status.</span>
            {dataUpdatedAt > 0 && (
              <span className="text-cyan">
                &middot; Updated {new Date(dataUpdatedAt).toLocaleTimeString()}
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <div className="glass-pill relative inline-flex items-center px-3.5 py-2 gap-2">
            <Calendar className="w-4 h-4 text-muted shrink-0" />
            <select
              aria-label="Select allocation round"
              value={selectedCycleId}
              onChange={(e) => setSelectedCycleId(e.target.value)}
              className="appearance-none bg-transparent pr-6 text-xs font-semibold text-text focus:outline-none cursor-pointer max-w-[220px] truncate"
            >
              {cycles?.map((c) => (
                <option key={c._id} value={c._id} className="bg-surface text-text">
                  {c.title} ({c.status})
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted pointer-events-none shrink-0 -ml-5" />
          </div>

          <button
            type="button"
            onClick={() => refetchApp()}
            aria-label="Refresh application status"
            title="Refresh status"
            className="glass-pill p-2.5 text-text hover:border-border/35 transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <Toast
        message={banner?.text ?? null}
        type={banner?.type === 'success' ? 'success' : 'error'}
        onDismiss={() => setBanner(null)}
      />

      {/* Horizontal Circle Stepper Card */}
      <ApplicationTimeline application={myApp} cycle={activeCycle} />

      {isAppLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-4">
            <StatCardSkeleton />
            <Card className="p-6 space-y-3">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </Card>
          </div>
          <Card className="p-6 space-y-3">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </Card>
        </div>
      ) : !myApp ? (
        <EmptyState
          icon={<Clock className="w-6 h-6" />}
          title="No Application Submitted Yet"
          description="You have not submitted a hostel application for this allotment round yet."
          action={
            <Link
              href="/student/apply"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-pill bg-primary text-primary-text border border-border/25 text-xs font-bold shadow-pill-soft hover:opacity-90 transition"
            >
              Start Room Application <ArrowRight className="w-4 h-4" />
            </Link>
          }
        />
      ) : (
        <>
          {/* Contextual Status Banner Card (derived from real status & publication guard) */}
          <Card className="p-5 sm:px-6 sm:py-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill text-xs font-bold border ${displayMeta.badgeClass}`}
                >
                  <span className={`w-2 h-2 rounded-full ${displayMeta.dotClass}`} />
                  Current Status: {displayMeta.label}
                </span>
                <span className="text-xs text-muted">
                  Submitted {new Date(myApp.submittedAt).toLocaleDateString()}
                </span>
              </div>

              {myApp.canWithdraw && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => setWithdrawModalOpen(true)}
                  className="self-start sm:self-auto"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Withdraw Application
                </Button>
              )}
            </div>

            {effectiveStatus === 'ALLOCATED' && (
              <div className="p-4 rounded-2xl bg-surface/50 border border-border/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-pill-active border-2 border-border/40 text-pill-active-text flex items-center justify-center shrink-0">
                    <Check className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-text">
                      Hostel Room Confirmed &amp; Allotted
                    </h2>
                    <p className="text-xs text-muted mt-0.5">
                      Officially confirmed
                      {publishedResult?.publishedAt
                        ? ` on ${new Date(publishedResult.publishedAt).toLocaleDateString()}`
                        : ''}
                      . Inspect your assignment or download your slip.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href="/student/result"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-pill bg-surface/55 border border-border/25 text-text text-xs font-semibold hover:bg-surface/80 transition"
                  >
                    Open Allotment Letter <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleDownloadPdf}
                    loading={downloadingPdf}
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Download PDF Slip
                  </Button>
                </div>
              </div>
            )}

            {effectiveStatus === 'INELIGIBLE' && (
              <div className="p-4 rounded-2xl bg-danger/10 border border-danger/30 text-text space-y-2 text-xs">
                <p className="font-bold flex items-center gap-1.5 text-sm text-danger">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Action Needed: Eligibility Criteria Not Met
                </p>
                <p>
                  <strong>Reasons:</strong>{' '}
                  {myApp.ineligibilityReasons && myApp.ineligibilityReasons.length > 0
                    ? myApp.ineligibilityReasons.join('; ')
                    : 'Your application did not meet automated hostel eligibility criteria.'}
                </p>
                <p className="text-muted">
                  <strong>Next Steps:</strong> Please clear any pending tuition/hostel dues or contact the Housing Office with supporting documents to request a manual review (UNDER_REVIEW).
                </p>
              </div>
            )}

            {effectiveStatus === 'WAITLISTED' && (
              <div className="p-4 rounded-2xl bg-warning/10 border border-warning/30 text-text text-xs space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-sm text-warning">
                  <Hourglass className="w-4 h-4 shrink-0" />
                  Placed on Priority Waitlist{' '}
                  {myApp.waitlistRank ? `(Queue Position #${myApp.waitlistRank})` : ''}
                </p>
                <p className="text-muted">
                  All matching beds in this round have been allocated. You remain queued in order of merit; when vacancies open up, wardens promote waitlisted applicants automatically.
                </p>
              </div>
            )}

            {effectiveStatus === 'PENDING_PUBLICATION' && (
              <div className="p-4 rounded-2xl bg-surface/50 border border-border/20 text-text text-xs space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-sm text-text">
                  <Clock className="w-4 h-4 shrink-0 text-cyan" />
                  Allocation Processing &amp; Pending Publication
                </p>
                <p className="text-muted">
                  Final room assignments are being reviewed and verified by the Housing Office. Official results will appear once the cycle is published.
                </p>
              </div>
            )}

            {(effectiveStatus === 'SUBMITTED' ||
              effectiveStatus === 'UNDER_REVIEW' ||
              effectiveStatus === 'ELIGIBLE') && (
              <div className="p-4 rounded-2xl bg-surface/50 border border-border/20 text-text text-xs space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-sm text-text">
                  <Clock className="w-4 h-4 shrink-0 text-cyan" />
                  {effectiveStatus === 'UNDER_REVIEW'
                    ? 'Under Manual Staff Review'
                    : effectiveStatus === 'ELIGIBLE'
                    ? 'Eligibility Verified — Awaiting Allocation'
                    : 'Application Submitted — Awaiting Review'}
                </p>
                <p className="text-muted">
                  {effectiveStatus === 'UNDER_REVIEW'
                    ? 'A warden or housing administrator is currently reviewing your record. You will be notified as soon as a decision is finalized.'
                    : effectiveStatus === 'ELIGIBLE'
                    ? 'Your academic and residence eligibility checks passed. You are queued for deterministic roommate and room matching.'
                    : 'Your application is recorded and queued for automated eligibility verification.'}
                </p>
              </div>
            )}

            {(effectiveStatus === 'WITHDRAWN' || effectiveStatus === 'REJECTED') && (
              <div className="p-4 rounded-2xl bg-surface/55 border border-border/15 text-muted text-xs flex items-center gap-2">
                <XCircle className="w-4 h-4 text-muted shrink-0" />
                <span>
                  This application is marked as <strong className="text-text">{rawStatus}</strong>. Contact the Student Housing Office if you require administrative assistance.
                </span>
              </div>
            )}
          </Card>

          {/* Compact Published Allotment Preview when ALLOCATED & PUBLISHED */}
          {effectiveStatus === 'ALLOCATED' && publishedResult?.assignment && (
            <Card className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-text">
                <Info className="w-4 h-4 text-text shrink-0" />
                Your Allotment Details
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
                  <div className="relative w-full sm:w-40 h-24 rounded-2xl overflow-hidden border border-border/20 bg-surface-elevated/70 shrink-0">
                    {!thumbError ? (
                      <Image
                        src="/images/campus-bg-mobile.webp"
                        alt={publishedResult.assignment.hostelId?.name || 'Hostel Residence'}
                        fill
                        sizes="160px"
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
                    <p className="text-base font-extrabold text-text truncate">
                      {publishedResult.assignment.hostelId?.name} (
                      {publishedResult.assignment.hostelId?.code})
                    </p>
                    <p className="text-xs text-muted flex items-center gap-1.5 flex-wrap">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Floor {publishedResult.assignment.roomId?.floor} &middot; Room{' '}
                        {publishedResult.assignment.roomId?.roomNumber} &middot; Bed{' '}
                        {publishedResult.assignment.bedId?.bedLabel}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="space-y-3 md:border-l border-border/15 md:pl-8">
                  <div className="flex items-start gap-3">
                    <Home className="w-4 h-4 text-text shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-muted font-medium">Roommate Harmony Score</p>
                      <p className="text-sm font-extrabold text-text">
                        {publishedResult.assignment.matchScore}% Living Compatibility
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="w-4 h-4 text-text shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-muted font-medium">
                        Allotment Verification Reference
                      </p>
                      <p className="text-sm font-mono font-bold text-text">
                        {publishedResult.verificationCode || publishedResult.assignment._id}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Two-Column Status Change History & Recent Notifications */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card strong className="lg:col-span-2 p-6">
              <h2 className="text-base font-extrabold text-text flex items-center gap-2 mb-5 pb-3 border-b border-border/15">
                <History className="w-4 h-4 text-text" />
                Status Change History ({historyList.length})
              </h2>

              {historyList.length === 0 ? (
                <p className="text-xs text-muted">No status transitions recorded yet.</p>
              ) : (
                <div className="space-y-4">
                  {historyList.map((entry, idx) => {
                    const toMeta = getStatusMeta(entry.to);
                    const safeLabel =
                      !isPublished && (entry.to === 'ALLOCATED' || entry.to === 'WAITLISTED')
                        ? 'Pending Publication'
                        : toMeta.label;
                    return (
                      <div
                        key={idx}
                        className="relative pl-6 pb-4 border-l-2 border-border/25 last:pb-0"
                      >
                        <span
                          className={`absolute -left-[7px] top-1 w-3 h-3 rounded-full ring-2 ring-background ${toMeta.dotClass}`}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            {entry.from && (
                              <span className="text-[11px] font-semibold text-muted">
                                {entry.from} &rarr;
                              </span>
                            )}
                            <span
                              className={`px-2.5 py-0.5 rounded-pill text-[10px] font-bold border ${toMeta.badgeClass}`}
                            >
                              {safeLabel}
                            </span>
                            <Badge variant="neutral">{entry.source}</Badge>
                          </div>
                          <span className="text-[11px] text-muted">
                            {new Date(entry.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-text leading-relaxed">{entry.reason}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card strong className="p-6">
              <div className="flex items-center justify-between gap-2 mb-5 pb-3 border-b border-border/15">
                <h2 className="text-base font-extrabold text-text flex items-center gap-2">
                  <Bell className="w-4 h-4 text-text" />
                  Recent Notifications
                </h2>
                {notifications && notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllReadMutation.mutate()}
                    disabled={markAllReadMutation.isPending}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-cyan hover:bg-surface/65 transition disabled:opacity-50"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark all read
                  </button>
                )}
              </div>
              <div className="space-y-2.5 max-h-96 overflow-y-auto">
                {notifications && notifications.length > 0 ? (
                  notifications.slice(0, 12).map((n) => (
                    <div
                      key={n._id}
                      className="p-3 rounded-2xl bg-surface/55 border border-border/15 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-text">{n.title}</p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] text-muted">
                            {new Date(n.sentAt).toLocaleDateString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => markReadMutation.mutate(n._id)}
                            disabled={markReadMutation.isPending}
                            aria-label="Mark notification as read"
                            title="Mark as read"
                            className="p-1 rounded-lg text-muted hover:text-success hover:bg-success/15 border border-transparent hover:border-success/30 transition disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-muted leading-snug">{n.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-muted text-center py-6">
                    No unread notifications right now.
                  </p>
                )}
              </div>
            </Card>
          </div>
        </>
      )}

      {/* Withdraw Confirmation Modal */}
      <Modal
        isOpen={withdrawModalOpen}
        onClose={() => setWithdrawModalOpen(false)}
        title="Confirm Application Withdrawal"
        subtitle="Withdrawing marks your application as WITHDRAWN for this allocation cycle."
      >
        <p className="text-xs text-muted leading-relaxed">
          You will not be included in the upcoming room allotment unless reinstated by a system administrator.
        </p>

        <Textarea
          label="Reason (Optional)"
          rows={2}
          value={withdrawReason}
          onChange={(e) => setWithdrawReason(e.target.value)}
          placeholder="e.g. Opting for off-campus housing this semester..."
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={() => setWithdrawModalOpen(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={withdrawMutation.isPending}
            onClick={() => withdrawMutation.mutate()}
          >
            {withdrawMutation.isPending ? 'Withdrawing...' : 'Confirm Withdrawal'}
          </Button>
        </div>
      </Modal>
    </main>
  );
}
