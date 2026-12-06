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

export const STATUS_SOURCES = ['SYSTEM', 'STAFF', 'STUDENT'] as const;
export type StatusChangeSource = (typeof STATUS_SOURCES)[number];

/**
 * Staff roles cannot directly assign terminal allocation outcomes via manual status endpoints.
 * ALLOCATED and WAITLISTED only originate from draft publication or waitlist promotion.
 */
export const FORBIDDEN_MANUAL_STATUSES: readonly ApplicationStatus[] = ['ALLOCATED', 'WAITLISTED'];

export const BULK_ALLOWED_STAFF_STATUSES = ['UNDER_REVIEW', 'REJECTED'] as const;

/**
 * Authoritative state machine for Hostel Application status transitions.
 *
 * - SUBMITTED -> UNDER_REVIEW | ELIGIBLE | INELIGIBLE | WITHDRAWN | REJECTED
 * - UNDER_REVIEW -> ELIGIBLE | INELIGIBLE | WITHDRAWN | REJECTED
 * - INELIGIBLE -> UNDER_REVIEW | ELIGIBLE | WITHDRAWN | REJECTED
 * - ELIGIBLE -> UNDER_REVIEW | INELIGIBLE | ALLOCATED | WAITLISTED | WITHDRAWN | REJECTED
 * - WAITLISTED -> ALLOCATED | WITHDRAWN
 * - ALLOCATED, REJECTED, WITHDRAWN -> [] (terminal unless overridden by SYSADMIN with reason)
 */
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

export function canTransition(from: ApplicationStatus, to: ApplicationStatus): boolean {
  if (from === to) return false;
  const allowed = ALLOWED_STATUS_TRANSITIONS[from];
  if (!allowed) return false;
  return allowed.includes(to);
}

export function getAllowedNextStatuses(from: ApplicationStatus, isSysAdmin = false): ApplicationStatus[] {
  if (isSysAdmin) {
    return APPLICATION_STATUSES.filter(
      (s) => s !== from && !FORBIDDEN_MANUAL_STATUSES.includes(s)
    );
  }
  return ALLOWED_STATUS_TRANSITIONS[from].filter((s) => !FORBIDDEN_MANUAL_STATUSES.includes(s));
}
