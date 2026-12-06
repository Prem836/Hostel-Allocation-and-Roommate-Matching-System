'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Lock,
  Clock,
  CheckCircle2,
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
} from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import ApplicationTimeline from '@/components/ApplicationTimeline';
import { getStatusMeta } from '@/lib/statusConstants';

export default function StudentApplicationStatusPage() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [isTabVisible, setIsTabVisible] = useState(true);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Visibility-aware polling: stop polling when tab is hidden, poll every 30s while visible
  useEffect(() => {
    const updateVisibility = () => {
      setIsTabVisible(document.visibilityState === 'visible');
    };
    updateVisibility();
    document.addEventListener('visibilitychange', updateVisibility);
    return () => document.removeEventListener('visibilitychange', updateVisibility);
  }, []);

  const pollInterval = isTabVisible ? 30_000 : false;

  const { data: cycles } = useQuery({
    queryKey: ['cycles-all'],
    queryFn: async () => {
      const list = (await api.get('/cycles')).data.data as any[];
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
  } = useQuery({
    queryKey: ['my-application', selectedCycleId, user?._id],
    queryFn: async () => {
      const res = await api.get(`/cycles/${selectedCycleId}/my-application`);
      return res.data.data;
    },
    enabled: !!selectedCycleId && !!user && user.role === 'STUDENT',
    refetchInterval: pollInterval,
  });

  const { data: notifications } = useQuery({
    queryKey: ['my-notifications', user?._id],
    queryFn: async () => {
      const res = await api.get('/publication/notifications');
      return res.data.data as any[];
    },
    enabled: !!user,
    refetchInterval: pollInterval,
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

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white p-8 rounded-3xl border border-[#B1D3B9] shadow-xs">
          <Lock className="w-10 h-10 text-[#659287] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-[#1e3831]">Sign in to Track Application Status</h1>
          <p className="text-sm text-[#3f5c53] mt-2 mb-6">
            Log in with your student credentials to view live application updates, audit history, and allotment notices.
          </p>
          <Link
            href="/auth"
            className="inline-flex px-6 py-2.5 rounded-xl bg-[#659287] hover:bg-[#527a70] text-white text-sm font-semibold transition"
          >
            Sign In with Campus ID
          </Link>
        </div>
      </div>
    );
  }

  if (user.role !== 'STUDENT') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white p-8 rounded-3xl border border-[#B1D3B9] shadow-xs">
          <ShieldAlert className="w-10 h-10 text-[#659287] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-[#1e3831]">Student Status Tracker</h1>
          <p className="text-sm text-[#3f5c53] mt-2 mb-6">
            Staff members review and manage all student application statuses in the Warden Applications Desk.
          </p>
          <Link
            href="/warden/applications"
            className="inline-flex px-6 py-2.5 rounded-xl bg-[#659287] hover:bg-[#527a70] text-white text-sm font-semibold transition"
          >
            Open Staff Applications Desk
          </Link>
        </div>
      </div>
    );
  }

  const activeCycle = cycles?.find((c) => c._id === selectedCycleId) || cycles?.[0];
  const currentMeta = getStatusMeta(myApp?.status);
  const historyList = [...(myApp?.statusHistory || [])].reverse();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="px-3 py-1 bg-[#E6F2DD] text-[#1e3831] text-xs font-bold rounded-full border border-[#B1D3B9]">
            Live Application Status Tracker
          </span>
          <h1 className="text-3xl font-extrabold text-[#1e3831] mt-2">Application Status & History</h1>
          <p className="text-xs text-[#3f5c53] mt-1 flex items-center gap-2">
            <span>Auto-refreshes every 30s while this tab is active</span>
            {dataUpdatedAt > 0 && (
              <span className="text-[#659287]">
                · Last checked {new Date(dataUpdatedAt).toLocaleTimeString()}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCycleId}
            onChange={(e) => setSelectedCycleId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#B1D3B9] bg-white text-xs sm:text-sm font-semibold text-[#1e3831] focus:ring-1 focus:ring-[#659287] focus:outline-none"
          >
            {cycles?.map((c) => (
              <option key={c._id} value={c._id}>
                {c.title} ({c.status})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => refetchApp()}
            className="p-2.5 rounded-xl bg-white border border-[#B1D3B9] text-[#1e3831] hover:bg-[#E6F2DD]/50 transition"
            title="Refresh status"
          >
            <RefreshCw className="w-4 h-4 text-[#659287]" />
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      <AnimatePresence>
        {banner && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`p-4 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
              banner.type === 'success'
                ? 'bg-[#E6F2DD] border-[#88BDA4] text-[#1e3831]'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#659287]" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            )}
            {banner.text}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stepper Timeline */}
      <ApplicationTimeline application={myApp} cycle={activeCycle} />

      {isAppLoading ? (
        <div className="bg-white p-10 rounded-3xl border border-[#B1D3B9] text-center text-sm text-[#3f5c53]">
          Loading your application status...
        </div>
      ) : !myApp ? (
        <div className="bg-white p-10 rounded-3xl border border-[#B1D3B9] text-center space-y-4">
          <Clock className="w-10 h-10 text-[#659287] mx-auto" />
          <div>
            <h2 className="text-lg font-bold text-[#1e3831]">No Application Submitted Yet</h2>
            <p className="text-xs text-[#3f5c53] mt-1 max-w-md mx-auto">
              You have not submitted a hostel application for this allotment round yet.
            </p>
          </div>
          <Link
            href="/student/apply"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#659287] hover:bg-[#527a70] text-white text-xs font-bold transition"
          >
            Start Room Application <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <>
          {/* Contextual Guidance Card + Action Controls */}
          <div className="bg-white rounded-3xl border border-[#B1D3B9] shadow-xs p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border ${currentMeta.badgeClass}`}
                >
                  <span className={`w-2 h-2 rounded-full ${currentMeta.dotClass}`} />
                  Current Status: {currentMeta.label}
                </span>
                <span className="text-xs text-[#3f5c53]">
                  Submitted {new Date(myApp.submittedAt).toLocaleDateString()}
                </span>
              </div>

              {myApp.canWithdraw && (
                <button
                  type="button"
                  onClick={() => setWithdrawModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold transition self-start sm:self-auto"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Withdraw Application
                </button>
              )}
            </div>

            {/* Status-Specific Guidance */}
            {myApp.status === 'INELIGIBLE' && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 space-y-2 text-xs">
                <p className="font-bold flex items-center gap-1.5 text-sm">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  Action Needed: Eligibility Criteria Not Met
                </p>
                <p>
                  <strong>Reasons:</strong>{' '}
                  {myApp.ineligibilityReasons?.length > 0
                    ? myApp.ineligibilityReasons.join('; ')
                    : 'Your application did not meet automated hostel eligibility criteria.'}
                </p>
                <p className="text-rose-800">
                  <strong>Next Steps:</strong> Please clear any pending tuition/hostel dues or contact the Housing Office with supporting documents to request a manual review (`UNDER_REVIEW`).
                </p>
              </div>
            )}

            {myApp.status === 'UNDER_REVIEW' && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-sm">
                  <Clock className="w-4 h-4 text-amber-600" />
                  Under Manual Staff Review
                </p>
                <p>
                  A warden or housing administrator is currently reviewing your record. You will be notified as soon as a decision is finalized.
                </p>
              </div>
            )}

            {myApp.status === 'WAITLISTED' && (
              <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-sm">
                  <Hourglass className="w-4 h-4 text-indigo-600" />
                  Placed on Priority Waitlist {myApp.waitlistRank ? `(Queue Position #${myApp.waitlistRank})` : ''}
                </p>
                <p>
                  All matching beds in this round have been allocated. You remain queued in order of merit; when vacancies open up, wardens promote waitlisted applicants automatically.
                </p>
              </div>
            )}

            {myApp.status === 'ALLOCATED' && (
              <div className="p-4 rounded-2xl bg-[#E6F2DD] border border-[#88BDA4] text-[#1e3831] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <p className="font-bold flex items-center gap-1.5 text-sm">
                    <CheckCircle2 className="w-4 h-4 text-[#659287]" />
                    Hostel Room Allocated & Published!
                  </p>
                  <p className="text-[#3f5c53]">
                    View your room assignment, roommate compatibility breakdown, and official verification slip.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/student/result"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#88BDA4] text-[#1e3831] text-xs font-bold hover:bg-[#f7faf5] transition"
                  >
                    View Allotment Result <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={downloadingPdf}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#659287] hover:bg-[#527a70] text-white text-xs font-bold transition"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    {downloadingPdf ? 'Preparing PDF...' : 'PDF Slip'}
                  </button>
                </div>
              </div>
            )}

            {(myApp.status === 'WITHDRAWN' || myApp.status === 'REJECTED') && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 text-xs flex items-center gap-2">
                <XCircle className="w-4 h-4 text-slate-600 shrink-0" />
                <span>
                  This application is marked as <strong>{myApp.status}</strong>. Contact the Student Housing Office if you require administrative assistance.
                </span>
              </div>
            )}
          </div>

          {/* Two-Column History & Notifications */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Status History List */}
            <div className="lg:col-span-2 bg-white rounded-3xl border border-[#B1D3B9] shadow-xs p-6">
              <h2 className="text-base font-extrabold text-[#1e3831] flex items-center gap-2 mb-5 pb-3 border-b border-[#B1D3B9]/40">
                <History className="w-4 h-4 text-[#659287]" />
                Status Change History ({historyList.length})
              </h2>

              {historyList.length === 0 ? (
                <p className="text-xs text-[#3f5c53]">No status transitions recorded yet.</p>
              ) : (
                <div className="space-y-4">
                  {historyList.map((entry: any, idx: number) => {
                    const toMeta = getStatusMeta(entry.to);
                    return (
                      <div
                        key={idx}
                        className="relative pl-6 pb-4 border-l-2 border-[#B1D3B9] last:pb-0"
                      >
                        <span
                          className={`absolute -left-[7px] top-1 w-3 h-3 rounded-full border-2 border-white ${toMeta.dotClass}`}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2">
                            {entry.from && (
                              <span className="text-[11px] font-semibold text-[#3f5c53]">
                                {entry.from} →
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${toMeta.badgeClass}`}
                            >
                              {toMeta.label}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#f7faf5] border border-[#B1D3B9]/60 text-[10px] font-semibold text-[#659287]">
                              {entry.source}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#3f5c53]">
                            {new Date(entry.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-[#1e3831] leading-relaxed">{entry.reason}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Status Notifications Panel */}
            <div className="bg-white rounded-3xl border border-[#B1D3B9] shadow-xs p-6">
              <h2 className="text-base font-extrabold text-[#1e3831] flex items-center gap-2 mb-5 pb-3 border-b border-[#B1D3B9]/40">
                <Bell className="w-4 h-4 text-[#659287]" />
                Recent Notifications
              </h2>
              <div className="space-y-2.5 max-h-96 overflow-y-auto">
                {notifications && notifications.length > 0 ? (
                  notifications.slice(0, 12).map((n: any) => (
                    <div
                      key={n._id}
                      className="p-3 rounded-2xl bg-[#E6F2DD]/40 border border-[#B1D3B9]/70 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-[#1e3831]">{n.title}</p>
                        <span className="text-[10px] text-[#659287]">
                          {new Date(n.sentAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-[#3f5c53] leading-snug">{n.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#659287] text-center py-6">
                    No notifications received yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Withdraw Confirmation Modal */}
      <AnimatePresence>
        {withdrawModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#1e3831]/40 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-md w-full p-6 border border-[#B1D3B9] shadow-xl space-y-4"
            >
              <h3 className="text-lg font-bold text-[#1e3831] flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                Confirm Application Withdrawal
              </h3>
              <p className="text-xs text-[#3f5c53]">
                Withdrawing your application marks it as <strong>WITHDRAWN</strong> for this cycle. You will not be included in the upcoming room allotment unless reinstated by a system administrator.
              </p>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1e3831] mb-1">
                  Reason (optional)
                </label>
                <textarea
                  rows={2}
                  value={withdrawReason}
                  onChange={(e) => setWithdrawReason(e.target.value)}
                  placeholder="e.g. Opting for off-campus housing this semester..."
                  className="w-full p-2.5 text-xs rounded-xl border border-[#B1D3B9] focus:outline-none focus:ring-1 focus:ring-[#659287]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWithdrawModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#3f5c53] hover:bg-[#E6F2DD]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={withdrawMutation.isPending}
                  onClick={() => withdrawMutation.mutate()}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold"
                >
                  {withdrawMutation.isPending ? 'Withdrawing...' : 'Confirm Withdrawal'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
