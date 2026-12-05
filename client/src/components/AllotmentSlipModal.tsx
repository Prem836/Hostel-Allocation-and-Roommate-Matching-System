'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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

/**
 * Generates a deterministic 11x11 verification matrix SVG patterned like a collegiate QR badge
 * strictly from the cryptographic verificationCode so it is consistent offline and crisp in print.
 */
function VerificationMatrixQr({ code }: { code: string }) {
  const size = 11;
  const cells: boolean[][] = [];

  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      // Top-left, top-right, bottom-left 3x3 finder corners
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
        row.push(((charCode + r * 7 + c * 13) % 2) === 0);
      }
    }
    cells.push(row);
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-20 h-20 border-2 border-[#1e3831] p-1 bg-white rounded-lg"
      aria-label={`Verification QR for ${code}`}
    >
      {cells.map((row, r) =>
        row.map((filled, c) =>
          filled ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#1e3831" /> : null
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
  if (!isOpen) return null;

  const { assignment, publishedAt, roommates = [], verificationCode } = result;
  const refCode = verificationCode || assignment._id.slice(-12).toUpperCase();
  const student = assignment.studentId;
  const hostel = assignment.hostelId;
  const room = assignment.roomId;
  const bed = assignment.bedId;

  const handlePrint = () => {
    window.print();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 bg-[#1e3831]/60 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex items-start sm:items-center justify-center no-print-backdrop">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96 }}
          className="w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-[#B1D3B9] overflow-hidden my-4"
        >
          {/* Top Action Bar (Hidden when printing) */}
          <div className="no-print bg-[#E6F2DD] border-b border-[#B1D3B9] px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1e3831]">
              <ShieldCheck className="w-4 h-4 text-[#659287]" />
              Print-Ready Official Collegiate Slip
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1e3831] hover:bg-[#2c5247] text-white text-xs font-bold transition"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Slip
              </button>
              <button
                type="button"
                onClick={onDownloadPdf}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#659287] hover:bg-[#527a70] text-white text-xs font-bold transition"
              >
                <FileDown className="w-3.5 h-3.5" />
                {downloading ? 'Preparing...' : 'Download PDF'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-[#3f5c53] hover:bg-white/80 transition"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Printable Slip Body */}
          <div id="printable-allotment-slip" className="p-6 sm:p-10 bg-white text-[#1e3831] space-y-6">
            {/* Institutional Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b-2 border-[#1e3831]">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-[#1e3831] text-white flex items-center justify-center shrink-0">
                  <Building2 className="w-7 h-7 text-[#E6F2DD]" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#659287]">
                    Office of Student Housing & Residence Affairs
                  </p>
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1e3831]">
                    OFFICIAL ROOM ALLOTMENT SLIP
                  </h2>
                  <p className="text-xs text-[#3f5c53] font-medium">
                    {cycleTitle} · Academic Year {academicYear}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 self-end sm:self-auto">
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F2DD] text-[#1e3831] border border-[#88BDA4]">
                    <CheckCircle2 className="w-3 h-3 text-[#659287]" />
                    CONFIRMED
                  </span>
                  <p className="text-[10px] text-[#3f5c53] mt-1 font-mono">REF: {refCode}</p>
                </div>
              </div>
            </div>

            {/* Student & Accommodation Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-[#B1D3B9] p-4 bg-[#f7faf5]/70 space-y-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#659287] border-b border-[#B1D3B9]/50 pb-1.5">
                  Allottee Particulars
                </h3>
                <div className="grid grid-cols-2 gap-y-2 text-xs">
                  <span className="text-[#3f5c53]">Full Name</span>
                  <span className="font-bold text-[#1e3831]">{student?.fullName || 'Verified Student'}</span>

                  <span className="text-[#3f5c53]">Registration No.</span>
                  <span className="font-mono font-bold text-[#1e3831]">
                    {student?.registrationNumber || '—'}
                  </span>

                  <span className="text-[#3f5c53]">Campus Email</span>
                  <span className="font-medium text-[#1e3831] truncate">{student?.email || '—'}</span>

                  {student?.department && (
                    <>
                      <span className="text-[#3f5c53]">Department</span>
                      <span className="font-semibold text-[#1e3831]">{student.department}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#B1D3B9] p-4 bg-[#E6F2DD]/25 space-y-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#659287] border-b border-[#B1D3B9]/50 pb-1.5">
                  Assigned Residence Unit
                </h3>
                <div className="grid grid-cols-2 gap-y-2 text-xs">
                  <span className="text-[#3f5c53]">Hostel Hall</span>
                  <span className="font-bold text-[#1e3831]">
                    {hostel?.name} ({hostel?.code})
                  </span>

                  <span className="text-[#3f5c53]">Floor / Room</span>
                  <span className="font-bold text-[#1e3831]">
                    Floor {room?.floor} · Room {room?.roomNumber}
                  </span>

                  <span className="text-[#3f5c53]">Bed & Room Type</span>
                  <span className="font-bold text-[#1e3831]">
                    Bed {bed?.bedLabel} ({room?.roomType})
                  </span>

                  <span className="text-[#3f5c53]">Accessibility / Fit</span>
                  <span className="font-semibold text-[#1e3831]">
                    {room?.isAccessible ? 'Accessible Unit · ' : ''}
                    {assignment.matchScore}% Match
                  </span>
                </div>
              </div>
            </div>

            {/* Co-occupants Summary */}
            {roommates.length > 0 && (
              <div className="rounded-2xl border border-[#B1D3B9] p-4">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#659287] mb-2">
                  Assigned Roommates
                </h3>
                <div className="flex flex-wrap gap-2">
                  {roommates.map((rm, i) => (
                    <span
                      key={i}
                      className="px-3 py-1.5 rounded-xl bg-[#f7faf5] border border-[#B1D3B9] text-xs font-semibold text-[#1e3831]"
                    >
                      {rm.fullName} ({rm.registrationNumber}) {rm.bedLabel ? `· Bed ${rm.bedLabel}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Check-in Instructions */}
            <div className="rounded-2xl bg-[#f7faf5] border border-[#B1D3B9]/80 p-4 text-xs text-[#3f5c53] space-y-1.5">
              <p className="font-bold text-[#1e3831] uppercase text-[11px] tracking-wider">
                Reporting & Key Handover Instructions
              </p>
              <p>1. Present this slip alongside your valid University ID Card at the respective Hostel Warden Desk.</p>
              <p>2. Complete key handover and furniture inventory verification within 7 days of semester check-in.</p>
              <p>3. This confirmation is cryptographically logged; unauthorized alterations invalidate allotment.</p>
            </div>

            {/* Footer Seal, QR Code & Signature */}
            <div className="pt-5 border-t border-[#B1D3B9] flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6">
              <div className="flex items-center gap-4">
                <VerificationMatrixQr code={refCode} />
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#659287]">
                    Digital Authenticity Seal
                  </p>
                  <p className="text-xs font-mono font-bold text-[#1e3831]">{refCode}</p>
                  <p className="text-[10px] text-[#3f5c53]">
                    Published: {new Date(publishedAt).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end text-right">
                <div className="flex items-center gap-1.5 text-[#659287] mb-1">
                  <Award className="w-5 h-5" />
                  <span className="text-[11px] font-bold uppercase tracking-wider">Digitally Verified</span>
                </div>
                <div className="w-44 border-b border-[#1e3831]/40 mb-1" />
                <p className="text-xs font-bold text-[#1e3831]">Chief Warden & Housing Registrar</p>
                <p className="text-[10px] text-[#3f5c53]">Campus Residence Allocation Authority</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
