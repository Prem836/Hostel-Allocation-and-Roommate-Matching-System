export const APPLICATION_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ELIGIBLE',
  'INELIGIBLE',
  'ALLOCATED',
  'WAITLISTED',
  'REJECTED',
  'WITHDRAWN',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const FORBIDDEN_MANUAL_STATUSES: readonly ApplicationStatus[] = ['ALLOCATED', 'WAITLISTED'];

export const ALLOWED_STATUS_TRANSITIONS: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'ELIGIBLE', 'INELIGIBLE', 'WITHDRAWN', 'REJECTED'],
  UNDER_REVIEW: ['ELIGIBLE', 'INELIGIBLE', 'WITHDRAWN', 'REJECTED'],
  INELIGIBLE: ['UNDER_REVIEW', 'ELIGIBLE', 'WITHDRAWN', 'REJECTED'],
  ELIGIBLE: ['UNDER_REVIEW', 'INELIGIBLE', 'ALLOCATED', 'WAITLISTED', 'WITHDRAWN', 'REJECTED'],
  WAITLISTED: ['ALLOCATED', 'WITHDRAWN'],
  ALLOCATED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

export function getAllowedStaffTransitions(from: ApplicationStatus, isSysAdmin = false): ApplicationStatus[] {
  if (isSysAdmin) {
    return APPLICATION_STATUSES.filter((s) => s !== from && !FORBIDDEN_MANUAL_STATUSES.includes(s));
  }
  return ALLOWED_STATUS_TRANSITIONS[from].filter((s) => !FORBIDDEN_MANUAL_STATUSES.includes(s));
}

export const STATUS_META: Record<
  ApplicationStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  SUBMITTED: {
    label: 'Submitted',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-500',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
    dotClass: 'bg-amber-500',
  },
  ELIGIBLE: {
    label: 'Eligible',
    badgeClass: 'bg-[#E6F2DD] text-[#1e3831] border-[#88BDA4]',
    dotClass: 'bg-[#659287]',
  },
  INELIGIBLE: {
    label: 'Ineligible',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-500',
  },
  ALLOCATED: {
    label: 'Allocated',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    dotClass: 'bg-emerald-600',
  },
  WAITLISTED: {
    label: 'Waitlisted',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    dotClass: 'bg-indigo-500',
  },
  REJECTED: {
    label: 'Rejected',
    badgeClass: 'bg-red-100 text-red-900 border-red-300',
    dotClass: 'bg-red-600',
  },
  WITHDRAWN: {
    label: 'Withdrawn',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    dotClass: 'bg-slate-500',
  },
};

export function getStatusMeta(status?: string) {
  if (!status || !(status in STATUS_META)) {
    return {
      label: status || 'Not Submitted',
      badgeClass: 'bg-gray-100 text-gray-600 border-gray-200',
      dotClass: 'bg-gray-400',
    };
  }
  return STATUS_META[status as ApplicationStatus];
}
