'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  History,
  Edit3,
  CheckCircle2,
  AlertCircle,
  X,
  ChevronLeft,
  ChevronRight,
  Users,
  ShieldAlert,
} from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import {
  APPLICATION_STATUSES,
  ApplicationStatus,
  getAllowedStaffTransitions,
  getStatusMeta,
} from '@/lib/statusConstants';

export interface ApplicationsReviewConsoleProps {
  cycleId: string;
  onCycleChange?: (cycleId: string) => void;
  cycles?: any[];
}

export default function ApplicationsReviewConsole({
  cycleId,
  onCycleChange,
  cycles,
}: ApplicationsReviewConsoleProps) {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isSysAdmin = user?.role === 'SYSADMIN';

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 15;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [historyDrawerApp, setHistoryDrawerApp] = useState<any | null>(null);
  const [editModalApp, setEditModalApp] = useState<any | null>(null);
  const [targetStatus, setTargetStatus] = useState<ApplicationStatus | ''>('');
  const [reason, setReason] = useState('');
  const [internalNotes, setInternalNotes] = useState('');

  const [bulkActionStatus, setBulkActionStatus] = useState<'UNDER_REVIEW' | 'REJECTED' | null>(null);
  const [bulkReason, setBulkReason] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: responseData, isLoading } = useQuery({
    queryKey: ['staff-applications', cycleId, statusFilter, searchQuery, page],
    queryFn: async () => {
      const res = await api.get(`/cycles/${cycleId}/applications`, {
        params: {
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          search: searchQuery.trim() || undefined,
          page,
          limit,
        },
      });
      return res.data as {
        data: any[];
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
          statusCounts: Record<string, number>;
        };
      };
    },
    enabled: !!cycleId,
  });

  const applications = responseData?.data || [];
  const meta = responseData?.meta;
  const statusCounts = meta?.statusCounts || {};

  const updateStatusMutation = useMutation({
    mutationFn: async () => {
      const res = await api.patch(`/cycles/${cycleId}/applications/${editModalApp._id}/status`, {
        status: targetStatus,
        reason: reason.trim(),
        internalNotes: internalNotes.trim() || undefined,
      });
      return res.data.data;
    },
    onSuccess: () => {
      setBanner({ type: 'success', text: 'Application status updated and student notified.' });
      setEditModalApp(null);
      setTargetStatus('');
      setReason('');
      setInternalNotes('');
      queryClient.invalidateQueries({ queryKey: ['staff-applications'] });
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const bulkStatusMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/cycles/${cycleId}/applications/bulk-status`, {
        applicationIds: selectedIds,
        status: bulkActionStatus,
        reason: bulkReason.trim(),
      });
      return res.data.data;
    },
    onSuccess: (res) => {
      setBanner({
        type: res.failedCount > 0 ? 'error' : 'success',
        text: `Bulk update complete: ${res.updatedCount} updated${
          res.failedCount > 0 ? `, ${res.failedCount} skipped/invalid transitions` : ''
        }.`,
      });
      setBulkActionStatus(null);
      setBulkReason('');
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ['staff-applications'] });
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const toggleSelectAllOnPage = () => {
    const pageIds = applications.map((a) => a._id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const openUpdateModal = (app: any) => {
    const allowed = getAllowedStaffTransitions(app.status as ApplicationStatus, isSysAdmin);
    setEditModalApp(app);
    setTargetStatus(allowed[0] || '');
    setReason('');
    setInternalNotes('');
  };

  return (
    <div className="space-y-5">
      {/* Header & Optional Cycle Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#B1D3B9] shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#E6F2DD] text-[#659287] flex items-center justify-center border border-[#B1D3B9]">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#1e3831]">Applicant Status Register</h2>
            <p className="text-[11px] text-[#3f5c53]">
              Inspect policy clearance, review appeals, and record audited status updates.
            </p>
          </div>
        </div>

        {cycles && onCycleChange && (
          <select
            value={cycleId}
            onChange={(e) => {
              onCycleChange(e.target.value);
              setPage(1);
              setSelectedIds([]);
            }}
            className="px-3 py-2 rounded-xl border border-[#B1D3B9] bg-white text-xs font-semibold text-[#1e3831]"
          >
            {cycles.map((c) => (
              <option key={c._id} value={c._id}>
                {c.title} ({c.status})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Summary Chips */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('ALL');
            setPage(1);
          }}
          className={`px-3 py-1.5 rounded-full text-xs font-bold border transition flex items-center gap-1.5 ${
            statusFilter === 'ALL'
              ? 'bg-[#1e3831] text-white border-[#1e3831]'
              : 'bg-white text-[#1e3831] border-[#B1D3B9] hover:bg-[#E6F2DD]/50'
          }`}
        >
          <span>All</span>
          <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px]">
            {statusCounts.ALL ?? 0}
          </span>
        </button>

        {APPLICATION_STATUSES.map((st) => {
          const stMeta = getStatusMeta(st);
          const count = statusCounts[st] ?? 0;
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition flex items-center gap-1.5 ${
                active
                  ? 'ring-2 ring-[#659287] ' + stMeta.badgeClass
                  : stMeta.badgeClass + ' opacity-85 hover:opacity-100'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${stMeta.dotClass}`} />
              <span>{stMeta.label}</span>
              <span className="font-mono text-[10px] opacity-80">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Banner */}
      <AnimatePresence>
        {banner && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              banner.type === 'success'
                ? 'bg-[#E6F2DD] border-[#88BDA4] text-[#1e3831]'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#659287]" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600" />
              )}
              <span>{banner.text}</span>
            </div>
            <button type="button" onClick={() => setBanner(null)}>
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search + Bulk Actions Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-[#B1D3B9] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#659287] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search student name or registration no..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#B1D3B9] text-xs font-medium text-[#1e3831] focus:outline-none focus:ring-1 focus:ring-[#659287]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-[#B1D3B9] bg-white text-xs font-semibold text-[#1e3831]"
          >
            <option value="ALL">All Statuses</option>
            {APPLICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {getStatusMeta(st).label}
              </option>
            ))}
          </select>
        </div>

        {/* Bulk Selection Actions */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 bg-[#E6F2DD]/60 px-3 py-2 rounded-xl border border-[#88BDA4]">
            <span className="text-xs font-bold text-[#1e3831]">{selectedIds.length} selected</span>
            <button
              type="button"
              onClick={() => {
                setBulkActionStatus('UNDER_REVIEW');
                setBulkReason('');
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition"
            >
              Move to Under Review
            </button>
            <button
              type="button"
              onClick={() => {
                setBulkActionStatus('REJECTED');
                setBulkReason('');
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition"
            >
              Reject
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-[11px] font-bold text-[#3f5c53] hover:underline ml-1"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Applications Table */}
      <div className="bg-white rounded-2xl border border-[#B1D3B9] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#E6F2DD]/60 border-b border-[#B1D3B9] text-[11px] font-bold uppercase text-[#1e3831]">
                <th className="p-3.5 w-10">
                  <input
                    type="checkbox"
                    checked={
                      applications.length > 0 &&
                      applications.every((a) => selectedIds.includes(a._id))
                    }
                    onChange={toggleSelectAllOnPage}
                    className="accent-[#659287] w-4 h-4 rounded"
                    aria-label="Select all applications on page"
                  />
                </th>
                <th className="p-3.5">Student Name</th>
                <th className="p-3.5">Reg. Number</th>
                <th className="p-3.5">CGPA</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Last Updated</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B1D3B9]/40 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#3f5c53]">
                    Loading cycle applications...
                  </td>
                </tr>
              ) : applications.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#3f5c53]">
                    No applications match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                applications.map((app) => {
                  const stMeta = getStatusMeta(app.status);
                  const student = app.studentId || {};
                  const allowedNext = getAllowedStaffTransitions(
                    app.status as ApplicationStatus,
                    isSysAdmin
                  );
                  return (
                    <tr key={app._id} className="hover:bg-[#f7faf5] transition">
                      <td className="p-3.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(app._id)}
                          onChange={() => toggleRow(app._id)}
                          className="accent-[#659287] w-4 h-4 rounded"
                        />
                      </td>
                      <td className="p-3.5">
                        <p className="font-bold text-[#1e3831]">{student.fullName || 'Unknown'}</p>
                        <p className="text-[11px] text-[#3f5c53]">{student.email || '—'}</p>
                      </td>
                      <td className="p-3.5 font-mono font-semibold text-[#1e3831]">
                        {student.registrationNumber || '—'}
                      </td>
                      <td className="p-3.5 font-semibold text-[#1e3831]">
                        {Number(app.cgpa || 0).toFixed(2)}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${stMeta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${stMeta.dotClass}`} />
                          {stMeta.label}
                        </span>
                      </td>
                      <td className="p-3.5 text-[#3f5c53]">
                        {new Date(app.updatedAt || app.submittedAt).toLocaleString()}
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setHistoryDrawerApp(app)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#B1D3B9] bg-white hover:bg-[#E6F2DD]/50 text-[#1e3831] text-[11px] font-bold inline-flex items-center gap-1 transition"
                          >
                            <History className="w-3 h-3 text-[#659287]" /> History
                          </button>
                          <button
                            type="button"
                            disabled={allowedNext.length === 0}
                            onClick={() => openUpdateModal(app)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#659287] hover:bg-[#527a70] disabled:opacity-40 text-white text-[11px] font-bold inline-flex items-center gap-1 transition"
                          >
                            <Edit3 className="w-3 h-3" /> Update status
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#B1D3B9]/60 bg-[#f7faf5] flex items-center justify-between text-xs text-[#3f5c53]">
            <span>
              Page <strong>{meta.page}</strong> of <strong>{meta.totalPages}</strong> ({meta.total}{' '}
              applications)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-[#B1D3B9] bg-white disabled:opacity-40 font-bold flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                className="px-2.5 py-1 rounded-lg border border-[#B1D3B9] bg-white disabled:opacity-40 font-bold flex items-center gap-1"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Update Status Modal */}
      <AnimatePresence>
        {editModalApp && (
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
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#1e3831] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#659287]" />
                  Update Application Status
                </h3>
                <button type="button" onClick={() => setEditModalApp(null)}>
                  <X className="w-4 h-4 text-[#3f5c53]" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#f7faf5] border border-[#B1D3B9]/70 text-xs">
                <p className="font-bold text-[#1e3831]">
                  {editModalApp.studentId?.fullName} ({editModalApp.studentId?.registrationNumber})
                </p>
                <p className="text-[#3f5c53] mt-0.5">
                  Current Status: <strong>{editModalApp.status}</strong>
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1e3831] mb-1">
                  Target Status
                </label>
                <select
                  value={targetStatus}
                  onChange={(e) => setTargetStatus(e.target.value as ApplicationStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-[#B1D3B9] bg-white text-xs font-semibold text-[#1e3831]"
                >
                  {getAllowedStaffTransitions(editModalApp.status, isSysAdmin).map((st) => (
                    <option key={st} value={st}>
                      {getStatusMeta(st).label} ({st})
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-[#659287] mt-1">
                  Note: ALLOCATED and WAITLISTED can only be assigned through draft publication or waitlist promotion.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1e3831] mb-1">
                  Student-Visible Reason (min 10 characters)
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Provide a clear reason recorded in audit logs and status history..."
                  className="w-full p-2.5 text-xs rounded-xl border border-[#B1D3B9] focus:outline-none focus:ring-1 focus:ring-[#659287]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1e3831] mb-1">
                  Internal Staff Notes (optional, hidden from students)
                </label>
                <input
                  type="text"
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="e.g. Verified fee receipt #4412 at accounts counter"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#B1D3B9] focus:outline-none focus:ring-1 focus:ring-[#659287]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditModalApp(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#3f5c53] hover:bg-[#E6F2DD]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!targetStatus || reason.trim().length < 10 || updateStatusMutation.isPending}
                  onClick={() => updateStatusMutation.mutate()}
                  className="px-4 py-2 rounded-xl bg-[#659287] hover:bg-[#527a70] disabled:opacity-40 text-white text-xs font-bold"
                >
                  {updateStatusMutation.isPending ? 'Updating...' : 'Confirm Status Change'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bulk Action Confirmation Modal */}
      <AnimatePresence>
        {bulkActionStatus && (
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
              <h3 className="text-base font-bold text-[#1e3831]">
                Bulk Action: {bulkActionStatus === 'UNDER_REVIEW' ? 'Move to Under Review' : 'Reject'} ({selectedIds.length} applications)
              </h3>
              <p className="text-xs text-[#3f5c53]">
                Enter a shared reason (minimum 10 characters) that will be appended to each selected application&apos;s status history.
              </p>

              <textarea
                rows={3}
                value={bulkReason}
                onChange={(e) => setBulkReason(e.target.value)}
                placeholder="e.g. Applications flagged for verification of permanent residential distance documents..."
                className="w-full p-2.5 text-xs rounded-xl border border-[#B1D3B9] focus:outline-none focus:ring-1 focus:ring-[#659287]"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBulkActionStatus(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#3f5c53] hover:bg-[#E6F2DD]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={bulkReason.trim().length < 10 || bulkStatusMutation.isPending}
                  onClick={() => bulkStatusMutation.mutate()}
                  className="px-4 py-2 rounded-xl bg-[#1e3831] hover:bg-[#2c5247] disabled:opacity-40 text-white text-xs font-bold"
                >
                  {bulkStatusMutation.isPending ? 'Processing...' : 'Confirm Bulk Update'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full Status History Slide-Over Drawer */}
      <AnimatePresence>
        {historyDrawerApp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#1e3831]/40 backdrop-blur-xs flex justify-end"
            onClick={() => setHistoryDrawerApp(null)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="w-full max-w-md bg-white h-full shadow-2xl border-l border-[#B1D3B9] p-6 overflow-y-auto space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between border-b border-[#B1D3B9]/50 pb-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#659287]">
                    Full Audit History
                  </span>
                  <h3 className="text-lg font-extrabold text-[#1e3831]">
                    {historyDrawerApp.studentId?.fullName}
                  </h3>
                  <p className="text-xs text-[#3f5c53] font-mono">
                    {historyDrawerApp.studentId?.registrationNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryDrawerApp(null)}
                  className="p-1.5 rounded-lg hover:bg-[#E6F2DD] text-[#3f5c53]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                {[...(historyDrawerApp.statusHistory || [])].reverse().map((entry: any, i: number) => {
                  const metaEntry = getStatusMeta(entry.to);
                  return (
                    <div key={i} className="p-3.5 rounded-2xl border border-[#B1D3B9]/70 bg-[#f7faf5]/60 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {entry.from && <span className="text-[11px] text-[#3f5c53]">{entry.from} →</span>}
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${metaEntry.badgeClass}`}>
                            {entry.to}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-[#659287]">{entry.source}</span>
                      </div>
                      <p className="text-[#1e3831]">{entry.reason}</p>
                      {entry.internalNotes && (
                        <p className="text-[11px] bg-amber-50 border border-amber-200 text-amber-900 p-2 rounded-lg">
                          <strong>Internal Note:</strong> {entry.internalNotes}
                        </p>
                      )}
                      <div className="flex items-center justify-between text-[10px] text-[#3f5c53] pt-1">
                        <span>Actor: {entry.changedBy}</span>
                        <span>{new Date(entry.timestamp).toLocaleString()}</span>
                      </div>
                    </div>
                  );
                })}
                {(!historyDrawerApp.statusHistory || historyDrawerApp.statusHistory.length === 0) && (
                  <p className="text-xs text-[#3f5c53]">No status history recorded.</p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
