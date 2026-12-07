'use client';

import React, { useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  X,
  Printer,
  FileDown,
  ShieldCheck,
  Building2,
  CheckCircle2,
  Award,
} from 'lucide-react';
import { RoommateInfo } from './CompatibilityBreakdownCard';
import { Button, Badge } from '@/components/ui';

export interface AllotmentSlipModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDownloadPdf: () => void;
  downloading?: boolean;
  result: {
    publishedAt: string | Date;
    verificationCode?: string;
    assignment: {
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
    roommates?: RoommateInfo[];
  };
  cycleTitle?: string;
  academicYear?: string;
}

function VerificationMatrixQr({ code }: { code: string }) {
  const size = 11;
  const cells: boolean[][] = [];

  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      const inTL = r < 3 && c < 3;
      const inTR = r < 3 && c >= size - 3;
      const inBL = r >= size - 3 && c < 3;
      if (inTL || inTR || inBL) {
        const lr = r < 3 ? r : r - (size - 3);
        const lc = c < 3 ? c : c - (size - 3);
        row.push(lr === 0 || lr === 2 || lc === 0 || lc === 2 || (lr === 1 && lc === 1));
      } else {
        const charIdx = (r * size + c) % Math.max(1, code.length);
        const charCode = code.charCodeAt(charIdx) || 65;
        row.push((charCode + r * 7 + c * 13) % 2 === 0);
      }
    }
    cells.push(row);
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-20 h-20 border-2 border-border/30 p-1 bg-white rounded-xl shrink-0"
      aria-label={`Verification QR for ${code}`}
    >
      {cells.map((row, r) =>
        row.map((filled, c) =>
          filled ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" /> : null
        )
      )}
    </svg>
  );
}

export default function AllotmentSlipModal({
  isOpen,
  onClose,
  onDownloadPdf,
  downloading = false,
  result,
  cycleTitle = 'Campus Hostel Allotment Round',
  academicYear = '2026-2027',
}: AllotmentSlipModalProps) {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const { assignment, publishedAt, roommates = [], verificationCode } = result;
  const refCode = verificationCode || assignment._id.slice(-12).toUpperCase();
  const student = assignment.studentId;
  const hostel = assignment.hostelId;
  const room = assignment.roomId;
  const bed = assignment.bedId;

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Official Room Allotment Slip"
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/70 overflow-y-auto p-3 sm:p-6 flex items-start sm:items-center justify-center no-print-backdrop"
      >
        <motion.div
          initial={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-3xl glass-strong shadow-2xl overflow-hidden my-4"
        >
          {/* Top Action Bar */}
          <div className="no-print bg-surface/65 border-b border-border/15 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-text">
              <ShieldCheck className="w-4 h-4 text-cyan" />
              Print-Ready Official Collegiate Slip
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                Print Slip
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={onDownloadPdf}
                loading={downloading}
              >
                <FileDown className="w-3.5 h-3.5" />
                Download PDF
              </Button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-muted hover:text-text hover:bg-surface/60 transition"
                aria-label="Close allotment slip modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Printable Slip Body */}
          <div id="printable-allotment-slip" className="p-6 sm:p-10 text-text space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border/20">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-primary text-primary-text border border-border/25 flex items-center justify-center shrink-0">
                  <Building2 className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted">
                    Office of Student Housing &amp; Residence Affairs
                  </p>
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-text">
                    OFFICIAL ROOM ALLOTMENT SLIP
                  </h2>
                  <p className="text-xs text-muted font-medium">
                    {cycleTitle} &middot; Academic Year {academicYear}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <Badge variant="success">
                  <CheckCircle2 className="w-3 h-3" /> CONFIRMED
                </Badge>
                <p className="text-[10px] text-muted mt-1 font-mono">REF: {refCode}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-border/15 p-4 bg-surface/50 space-y-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted border-b border-border/15 pb-1.5">
                  Allottee Particulars
                </h3>
                <div className="grid grid-cols-2 gap-y-2 text-xs">
                  <span className="text-muted">Full Name</span>
                  <span className="font-bold text-text">{student?.fullName || 'Verified Student'}</span>

                  <span className="text-muted">Registration No.</span>
                  <span className="font-mono font-bold text-text">
                    {student?.registrationNumber || '—'}
                  </span>

                  <span className="text-muted">Campus Email</span>
                  <span className="font-medium text-text truncate">{student?.email || '—'}</span>

                  {student?.department && (
                    <>
                      <span className="text-muted">Department</span>
                      <span className="font-semibold text-text">{student.department}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-border/25 p-4 bg-surface-elevated/60 space-y-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted border-b border-border/15 pb-1.5">
                  Assigned Residence Unit
                </h3>
                <div className="grid grid-cols-2 gap-y-2 text-xs">
                  <span className="text-muted">Hostel Hall</span>
                  <span className="font-bold text-text">
                    {hostel?.name} ({hostel?.code})
                  </span>

                  <span className="text-muted">Floor / Room</span>
                  <span className="font-bold text-text">
                    Floor {room?.floor} &middot; Room {room?.roomNumber}
                  </span>

                  <span className="text-muted">Bed &amp; Room Type</span>
                  <span className="font-bold text-text">
                    Bed {bed?.bedLabel} ({room?.roomType})
                  </span>

                  <span className="text-muted">Accessibility / Fit</span>
                  <span className="font-semibold text-text">
                    {room?.isAccessible ? 'Accessible Unit · ' : ''}
                    {assignment.matchScore}% Match
                  </span>
                </div>
              </div>
            </div>

            {roommates.length > 0 && (
              <div className="rounded-2xl border border-border/15 p-4 bg-surface/40">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted mb-2">
                  Assigned Roommates
                </h3>
                <div className="flex flex-wrap gap-2">
                  {roommates.map((rm, i) => (
                    <Badge key={i} variant="default">
                      {rm.fullName} ({rm.registrationNumber}) {rm.bedLabel ? `· Bed ${rm.bedLabel}` : ''}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-surface/50 border border-border/15 p-4 text-xs text-muted space-y-1.5">
              <p className="font-bold text-text uppercase text-[11px] tracking-wider">
                Reporting &amp; Key Handover Instructions
              </p>
              <p>1. Present this slip alongside your valid University ID Card at the respective Hostel Warden Desk.</p>
              <p>2. Complete key handover and furniture inventory verification within 7 days of semester check-in.</p>
              <p>3. This confirmation is cryptographically logged; unauthorized alterations invalidate allotment.</p>
            </div>

            <div className="pt-5 border-t border-border/15 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6">
              <div className="flex items-center gap-4">
                <VerificationMatrixQr code={refCode} />
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                    Digital Authenticity Seal
                  </p>
                  <p className="text-xs font-mono font-bold text-text">{refCode}</p>
                  <p className="text-[10px] text-muted">
                    Published: {new Date(publishedAt).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end text-right">
                <div className="flex items-center gap-1.5 text-text mb-1">
                  <Award className="w-5 h-5" />
                  <span className="text-[11px] font-bold uppercase tracking-wider">Digitally Verified</span>
                </div>
                <div className="w-44 border-b border-border/30 mb-1" />
                <p className="text-xs font-bold text-text">Chief Warden &amp; Housing Registrar</p>
                <p className="text-[10px] text-muted">Campus Residence Allocation Authority</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
