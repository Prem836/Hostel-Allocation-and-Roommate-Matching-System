'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  History,
  Edit3,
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
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  TableSkeleton,
  Textarea,
  Toast,
} from '@/components/ui';

export interface CycleRef {
  _id: string;
  title: string;
  status: string;
}

interface StatusHistoryEntry {
  from?: string | null;
  to: string;
  source: string;
  reason: string;
  changedBy: string;
  internalNotes?: string;
  timestamp: string;
}

interface StaffApplicationRow {
  _id: string;
  status: ApplicationStatus;
  cgpa?: number;
  submittedAt: string;
  updatedAt?: string;
  statusHistory?: StatusHistoryEntry[];
  studentId?: {
    fullName?: string;
    email?: string;
    registrationNumber?: string;
  };
}

interface ApplicationsMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  statusCounts: Record<string, number>;
}

export interface ApplicationsReviewConsoleProps {
  cycleId: string;
  onCycleChange?: (cycleId: string) => void;
  cycles?: CycleRef[];
}

export default function ApplicationsReviewConsole({
  cycleId,
  onCycleChange,
  cycles,
}: ApplicationsReviewConsoleProps) {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const shouldReduceMotion = useReducedMotion();
  const isSysAdmin = user?.role === 'SYSADMIN';

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 15;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [historyDrawerApp, setHistoryDrawerApp] = useState<StaffApplicationRow | null>(null);
  const [editModalApp, setEditModalApp] = useState<StaffApplicationRow | null>(null);
  const [targetStatus, setTargetStatus] = useState<ApplicationStatus | ''>('');
  const [reason, setReason] = useState('');
  const [internalNotes, setInternalNotes] = useState('');

  const [bulkActionStatus, setBulkActionStatus] = useState<'UNDER_REVIEW' | 'REJECTED' | null>(null);
  const [bulkReason, setBulkReason] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!historyDrawerApp) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHistoryDrawerApp(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [historyDrawerApp]);

  const { data: responseData, isLoading, isError, error } = useQuery<{
    data: StaffApplicationRow[];
    meta: ApplicationsMeta;
  }>({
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
      return res.data as { data: StaffApplicationRow[]; meta: ApplicationsMeta };
    },
    enabled: !!cycleId,
  });

  const applications = responseData?.data || [];
  const meta = responseData?.meta;
  const statusCounts = meta?.statusCounts || {};

  const updateStatusMutation = useMutation({
    mutationFn: async () => {
      if (!editModalApp) throw new Error('No application selected');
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
      return res.data.data as { updatedCount: number; failedCount: number };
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

  const openUpdateModal = (app: StaffApplicationRow) => {
    const allowed = getAllowedStaffTransitions(app.status, isSysAdmin);
    setEditModalApp(app);
    setTargetStatus(allowed[0] || '');
    setReason('');
    setInternalNotes('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-surface-elevated/80 text-text flex items-center justify-center border border-border/20 shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-text">Applicant Status Register</h2>
            <p className="text-[11px] text-muted">
              Inspect policy clearance, review appeals, and record audited status updates.
            </p>
          </div>
        </div>

        {cycles && onCycleChange && (
          <Select
            aria-label="Select cycle"
            value={cycleId}
            onChange={(e) => {
              onCycleChange(e.target.value);
              setPage(1);
              setSelectedIds([]);
            }}
            className="min-w-[220px]"
          >
            {cycles.map((c) => (
              <option key={c._id} value={c._id}>
                {c.title} ({c.status})
              </option>
            ))}
          </Select>
        )}
      </Card>

      {/* Summary Chips */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('ALL');
            setPage(1);
          }}
          className={`px-3 py-1.5 rounded-pill text-xs font-bold border transition flex items-center gap-1.5 ${
            statusFilter === 'ALL'
              ? 'bg-pill-active text-pill-active-text border-border/35 shadow-sm'
              : 'bg-surface/50 border-border/20 text-text hover:border-border/35'
          }`}
        >
          <span>All</span>
          <span className="text-[10px] opacity-80">({statusCounts.ALL ?? 0})</span>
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
              className={`px-3 py-1.5 rounded-pill text-xs font-bold border transition flex items-center gap-1.5 ${
                active
                  ? `ring-2 ring-primary ${stMeta.badgeClass}`
                  : `${stMeta.badgeClass} opacity-85 hover:opacity-100`
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${stMeta.dotClass}`} />
              <span>{stMeta.label}</span>
              <span className="font-mono text-[10px] opacity-80">({count})</span>
            </button>
          );
        })}
      </div>

      <Toast
        message={banner?.text ?? null}
        type={banner?.type === 'success' ? 'success' : 'error'}
        onDismiss={() => setBanner(null)}
      />

      {/* Search & Bulk Actions */}
      <Card className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="flex-1 max-w-sm">
            <Input
              aria-label="Search student name or registration number"
              icon={<Search className="w-4 h-4" />}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search student name or registration no..."
            />
          </div>

          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="sm:w-48"
          >
            <option value="ALL">All Statuses</option>
            {APPLICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {getStatusMeta(st).label}
              </option>
            ))}
          </Select>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 bg-primary/15 px-3 py-2 rounded-xl border border-primary/35">
            <span className="text-xs font-bold text-text">{selectedIds.length} selected</span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setBulkActionStatus('UNDER_REVIEW');
                setBulkReason('');
              }}
            >
              Move to Under Review
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              onClick={() => {
                setBulkActionStatus('REJECTED');
                setBulkReason('');
              }}
            >
              Reject
            </Button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-[11px] font-bold text-muted hover:text-text hover:underline ml-1"
            >
              Clear
            </button>
          </div>
        )}
      </Card>

      {/* Applications Data Table */}
      {isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : isError ? (
        <EmptyState
          icon={<ShieldAlert className="w-6 h-6 text-danger" />}
          title="Unable to Load Applications"
          description={getErrorMessage(error)}
        />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No Matching Applications"
          description="Try adjusting your status chip or search query to inspect other cycle records."
          action={
            (statusFilter !== 'ALL' || searchQuery) && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStatusFilter('ALL');
                  setSearchQuery('');
                  setPage(1);
                }}
              >
                Reset Filters
              </Button>
            )
          }
        />
      ) : (
        <Card strong className="overflow-hidden">
          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-surface-elevated border-b border-border/20 text-[11px] font-bold uppercase tracking-wider text-muted">
                <tr>
                  <th className="p-3.5 w-10">
                    <input
                      type="checkbox"
                      checked={
                        applications.length > 0 &&
                        applications.every((a) => selectedIds.includes(a._id))
                      }
                      onChange={toggleSelectAllOnPage}
                      className="accent-cyan w-4 h-4 rounded"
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
              <tbody className="divide-y divide-border/10 text-xs">
                {applications.map((app, rowIdx) => {
                  const stMeta = getStatusMeta(app.status);
                  const student = app.studentId || {};
                  const allowedNext = getAllowedStaffTransitions(app.status, isSysAdmin);
                  return (
                    <tr
                      key={app._id}
                      className={`transition hover:bg-primary/10 ${
                        rowIdx % 2 === 1 ? 'bg-surface/35' : ''
                      }`}
                    >
                      <td className="p-3.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(app._id)}
                          onChange={() => toggleRow(app._id)}
                          className="accent-cyan w-4 h-4 rounded"
                          aria-label={`Select ${student.fullName || 'application'}`}
                        />
                      </td>
                      <td className="p-3.5">
                        <p className="font-bold text-text">{student.fullName || 'Unknown'}</p>
                        <p className="text-[11px] text-muted">{student.email || '—'}</p>
                      </td>
                      <td className="p-3.5 font-mono font-semibold text-text">
                        {student.registrationNumber || '—'}
                      </td>
                      <td className="p-3.5 font-semibold text-text">
                        {Number(app.cgpa || 0).toFixed(2)}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-[11px] font-bold border whitespace-nowrap ${stMeta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${stMeta.dotClass}`} />
                          {stMeta.label}
                        </span>
                      </td>
                      <td className="p-3.5 text-muted whitespace-nowrap">
                        {new Date(app.updatedAt || app.submittedAt).toLocaleString()}
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setHistoryDrawerApp(app)}
                          >
                            <History className="w-3 h-3 text-cyan" /> History
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={allowedNext.length === 0}
                            onClick={() => openUpdateModal(app)}
                          >
                            <Edit3 className="w-3 h-3" /> Update status
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {meta && meta.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-border/15 bg-surface/55 flex items-center justify-between text-xs text-muted">
              <span>
                Page <strong className="text-text">{meta.page}</strong> of{' '}
                <strong className="text-text">{meta.totalPages}</strong> ({meta.total} applications)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Update Status Modal */}
      <Modal
        isOpen={Boolean(editModalApp)}
        onClose={() => setEditModalApp(null)}
        title="Update Application Status"
        subtitle={
          editModalApp
            ? `${editModalApp.studentId?.fullName || 'Student'} (${editModalApp.studentId?.registrationNumber || '—'})`
            : undefined
        }
      >
        {editModalApp && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-surface/65 border border-border/15 text-xs flex items-center justify-between">
              <span className="text-muted">Current Status</span>
              <Badge variant="primary">{editModalApp.status}</Badge>
            </div>

            <div>
              <Select
                label="Target Status"
                value={targetStatus}
                onChange={(e) => setTargetStatus(e.target.value as ApplicationStatus)}
              >
                {getAllowedStaffTransitions(editModalApp.status, isSysAdmin).map((st) => (
                  <option key={st} value={st}>
                    {getStatusMeta(st).label} ({st})
                  </option>
                ))}
              </Select>
              <p className="text-[10px] text-muted mt-1">
                Note: ALLOCATED and WAITLISTED can only be assigned via draft publication or waitlist promotion.
              </p>
            </div>

            <Textarea
              label="Student-Visible Reason (min 10 characters)"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Provide a clear reason recorded in audit logs and status history..."
            />

            <Input
              label="Internal Staff Notes (optional, hidden from students)"
              type="text"
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="e.g. Verified fee receipt #4412 at accounts counter"
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditModalApp(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={!targetStatus || reason.trim().length < 10}
                loading={updateStatusMutation.isPending}
                onClick={() => updateStatusMutation.mutate()}
              >
                Confirm Status Change
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Bulk Status Modal */}
      <Modal
        isOpen={Boolean(bulkActionStatus)}
        onClose={() => setBulkActionStatus(null)}
        title={`Bulk Action: ${
          bulkActionStatus === 'UNDER_REVIEW' ? 'Move to Under Review' : 'Reject'
        }`}
        subtitle={`Updating ${selectedIds.length} selected application(s)`}
      >
        <p className="text-xs text-muted">
          Enter a shared reason (minimum 10 characters) appended to each selected application&apos;s status history.
        </p>

        <Textarea
          label="Shared Reason"
          rows={3}
          value={bulkReason}
          onChange={(e) => setBulkReason(e.target.value)}
          placeholder="e.g. Applications flagged for verification of permanent residential distance documents..."
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={() => setBulkActionStatus(null)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={bulkActionStatus === 'REJECTED' ? 'danger' : 'primary'}
            disabled={bulkReason.trim().length < 10}
            loading={bulkStatusMutation.isPending}
            onClick={() => bulkStatusMutation.mutate()}
          >
            Confirm Bulk Update
          </Button>
        </div>
      </Modal>

      {/* Full Status History Slide-Over Drawer */}
      <AnimatePresence>
        {historyDrawerApp && (
          <motion.div
            initial={shouldReduceMotion ? undefined : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/65 flex justify-end"
            onClick={() => setHistoryDrawerApp(null)}
          >
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Application Status History Drawer"
              initial={shouldReduceMotion ? undefined : { x: '100%' }}
              animate={{ x: 0 }}
              exit={shouldReduceMotion ? undefined : { x: '100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              className="w-full max-w-md glass-strong h-full shadow-2xl border-l border-border/20 p-6 overflow-y-auto space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between border-b border-border/15 pb-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-cyan">
                    Full Audit History
                  </span>
                  <h3 className="text-lg font-extrabold text-text mt-0.5">
                    {historyDrawerApp.studentId?.fullName}
                  </h3>
                  <p className="text-xs text-muted font-mono">
                    {historyDrawerApp.studentId?.registrationNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryDrawerApp(null)}
                  aria-label="Close history drawer"
                  className="p-1.5 rounded-lg text-muted hover:text-text hover:bg-surface-elevated/60 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                {[...(historyDrawerApp.statusHistory || [])].reverse().map((entry, i) => {
                  const metaEntry = getStatusMeta(entry.to);
                  return (
                    <div
                      key={i}
                      className="p-3.5 rounded-2xl border border-border/15 bg-surface/55 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {entry.from && (
                            <span className="text-[11px] text-muted">{entry.from} →</span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-pill text-[10px] font-bold border ${metaEntry.badgeClass}`}
                          >
                            {entry.to}
                          </span>
                        </div>
                        <Badge variant="neutral">{entry.source}</Badge>
                      </div>
                      <p className="text-text leading-relaxed">{entry.reason}</p>
                      {entry.internalNotes && (
                        <p className="text-[11px] bg-warning/15 border border-warning/35 text-text p-2.5 rounded-xl">
                          <strong className="text-warning">Internal Note:</strong>{' '}
                          {entry.internalNotes}
                        </p>
                      )}
                      <div className="flex items-center justify-between text-[10px] text-muted pt-1 border-t border-border/10">
                        <span>Actor: {entry.changedBy}</span>
                        <span>{new Date(entry.timestamp).toLocaleString()}</span>
                      </div>
                    </div>
                  );
                })}
                {(!historyDrawerApp.statusHistory ||
                  historyDrawerApp.statusHistory.length === 0) && (
                  <p className="text-xs text-muted">No status history recorded.</p>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
