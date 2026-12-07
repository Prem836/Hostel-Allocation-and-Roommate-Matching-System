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
    badgeClass: 'bg-surface-elevated/80 text-text border-border/25',
    dotClass: 'bg-text',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    badgeClass: 'bg-warning/15 text-warning border-warning/35',
    dotClass: 'bg-warning',
  },
  ELIGIBLE: {
    label: 'Eligible',
    badgeClass: 'bg-cyan/15 text-cyan border-cyan/35',
    dotClass: 'bg-cyan',
  },
  INELIGIBLE: {
    label: 'Ineligible',
    badgeClass: 'bg-danger/15 text-danger border-danger/35',
    dotClass: 'bg-danger',
  },
  ALLOCATED: {
    label: 'Allocated',
    badgeClass: 'bg-success/15 text-success border-success/40',
    dotClass: 'bg-success',
  },
  WAITLISTED: {
    label: 'Waitlisted',
    badgeClass: 'bg-warning/15 text-warning border-warning/35',
    dotClass: 'bg-warning',
  },
  REJECTED: {
    label: 'Rejected',
    badgeClass: 'bg-danger/20 text-danger border-danger/45',
    dotClass: 'bg-danger',
  },
  WITHDRAWN: {
    label: 'Withdrawn',
    badgeClass: 'bg-muted/15 text-muted border-muted/30',
    dotClass: 'bg-muted',
  },
};

export function getStatusMeta(status?: string) {
  if (status === 'NOT_APPLIED_OR_INELIGIBLE') {
    return {
      label: 'Not Allotted',
      badgeClass: 'bg-muted/15 text-muted border-border/25',
      dotClass: 'bg-muted',
    };
  }
  if (!status || !(status in STATUS_META)) {
    return {
      label: status || 'Not Submitted',
      badgeClass: 'bg-muted/15 text-muted border-muted/25',
      dotClass: 'bg-muted',
    };
  }
  return STATUS_META[status as ApplicationStatus];
}
