# Policy-Driven Hostel Allocation Engine with Roommate Compatibility Matching (P03)

An end-to-end institutional hostel room allocation and roommate matching platform built with the Track J stack (Next.js, Node.js + Express, MongoDB with Replica Set, BullMQ + Redis).

## 🏛 Architecture & Modules
- **M1: Inventory Management** – Hostels, blocks, floors, rooms, and individual beds with accessibility tags.
- **M2: Application Intake** – Allocation cycles, submission windows, student applications.
- **M3: Eligibility Engine** – Policy rule validation with explainable rejection reasons.
- **M4: Preference Capture** – Ranked hostel and room type preferences.
- **M5: Compatibility Questionnaire** – Consent-based lifestyle survey; encrypted at rest; pairwise similarity scoring.
- **M6: Allocation Engine** – Deterministic, seeded background allocation worker honoring hard and soft constraints.
- **M7: Warden Review** – Interactive bed map with manual overrides requiring mandatory written justification.
- **M8: Waitlist Management** – Ordered waitlist with automated vacancy promotion.
- **M9: Publication & Records** – Transactional publication, PDF allocation letters, and immutable audit logs.

## 🚀 Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+
- Docker & Docker Compose
- Redis & MongoDB

### 2. Environment Setup
```bash
cp .env.example .env
```

### 3. Start Infrastructure
```bash
docker compose up -d
```

### 4. Install & Run
```bash
npm install
npm run dev
```

## 🔒 Security & Environment Notes
- **Never Commit or Zip `.env`**: `.env` files contain sensitive connection strings and secrets and are excluded by `.gitignore`. Never commit, share, or bundle active `.env` files into archive zips.
- **Production Secret Validation**: In `NODE_ENV=production`, the server strictly enforces that `JWT_SECRET` is at least 32 characters long and `DATA_ENCRYPTION_KEY` is a 64-character hex string (32 bytes). Known placeholder values are rejected at startup.
  Generate cryptographically secure values using:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- **Encryption Key Rotation Notice**: Rotating `DATA_ENCRYPTION_KEY` makes previously encrypted student lifestyle responses unreadable at rest. In the event of key rotation, students must re-submit their roommate questionnaires.
- **Client Session Token Storage**: JWT tokens are maintained in `localStorage` on the client web application to accommodate decoupled edge deployment across Vercel and Render while avoiding cross-origin third-party cookie restrictions. For institutional high-security tiers, an optional same-site reverse-proxy cookie architecture can be configured.

## ⚙️ Allocation Engine Logic & Constraints
- **Deterministic Seeded Tie-Breaking**: To eliminate non-transitivity and comparator instability, applicants are first indexed by stable MongoDB ObjectId string. Exactly one pseudo-random tiebreak key is pre-drawn per applicant from `seedrandom(seed)`. Applicants are then sorted by `CGPA desc`, `distanceFromCampusKm desc`, and then the pre-drawn tiebreaker key. Identical seeds guarantee 100% reproducible drafts.
- **Room Filling & Consolidation Scoring**:
  $$\text{Score} = (\text{PREFERENCE\_WEIGHT} \times \text{preferenceScore}) + (\text{COMPATIBILITY\_WEIGHT} \times \text{roomCompatibility})$$
  Where `PREFERENCE_WEIGHT = 0.6` and `COMPATIBILITY_WEIGHT = 0.4`. Empty rooms default to a neutral compatibility baseline of 50 points. Partially filled rooms with compatible roommates receive a `+15` room consolidation bonus, preferring room filling and cohesive roommate clusters over spreading single students across empty rooms.
- **Hard Constraints & Invariant Verification**:
  1. **Gender Isolation**: Male and female applicants are strictly placed in matching gender hostel blocks. Students registered with gender `OTHER` are placed exclusively into `COED` hostels; if no vacant COED beds are available, they are placed on the waitlist with the explicit reason `"No vacant COED hostel bed available for non-binary gender allocation"`.
  2. **Bed Capacity & Uniqueness**: Exactly one student per bed; no double booking.
  3. **Accessibility**: Students requiring ground-floor or wheelchair access (`isAccessibleNeed: true`) are assigned only to accessible rooms.
  4. **Quota Limits**: Per-hostel seat quotas defined on the allocation cycle (`cycle.quotas`) are strictly enforced.
  5. **Post-Draft Audit**: Every run concludes with a verification pass checking all hard constraints. If any violation is detected, `hardConstraintViolations > 0` throws an invariant failure.

## 📋 Application Status Tracking & Lifecycle
Every application status transition flows through `ApplicationStatusService.transition(...)`, which validates state machine rules (`canTransition`), appends to `statusHistory`, records an immutable `AuditEntry`, and dispatches an in-app `Notification`. Students never see `ALLOCATED` or `WAITLISTED` while an allocation draft is still in `DRAFT` or `APPROVED` state—these statuses apply only when an approved draft is transactionally **PUBLISHED** or upon post-publication waitlist promotion.

### Status Flow Diagram
```mermaid
stateDiagram-v2
    [*] --> SUBMITTED : Student applies
    SUBMITTED --> UNDER_REVIEW : Staff review
    SUBMITTED --> ELIGIBLE : Automated eligibility pass
    SUBMITTED --> INELIGIBLE : Automated eligibility fail
    SUBMITTED --> WITHDRAWN : Student withdraws (OPEN cycle)
    SUBMITTED --> REJECTED : Staff rejects

    UNDER_REVIEW --> ELIGIBLE : Cleared by staff / re-eval
    UNDER_REVIEW --> INELIGIBLE : Marked ineligible
    UNDER_REVIEW --> WITHDRAWN : Student withdraws (OPEN cycle)
    UNDER_REVIEW --> REJECTED : Rejected by staff

    INELIGIBLE --> UNDER_REVIEW : Appeal / staff review
    INELIGIBLE --> ELIGIBLE : Policy re-evaluation pass
    INELIGIBLE --> WITHDRAWN : Student withdraws (OPEN cycle)
    INELIGIBLE --> REJECTED : Rejected by staff

    ELIGIBLE --> UNDER_REVIEW : Held for review
    ELIGIBLE --> INELIGIBLE : Policy re-evaluation fail
    ELIGIBLE --> ALLOCATED : Draft PUBLISHED (SYSTEM)
    ELIGIBLE --> WAITLISTED : Draft PUBLISHED (SYSTEM)
    ELIGIBLE --> WITHDRAWN : Student withdraws (OPEN cycle)
    ELIGIBLE --> REJECTED : Rejected by staff

    WAITLISTED --> ALLOCATED : Waitlist promotion (SYSTEM)
    WAITLISTED --> WITHDRAWN : Student withdraws (OPEN cycle)

    ALLOCATED --> [*] : Terminal (SYSADMIN override only)
    REJECTED --> [*] : Terminal (SYSADMIN override only)
    WITHDRAWN --> [*] : Terminal (SYSADMIN override only)
```

### Allowed Transition Table
| Current Status | Allowed Next Statuses | Notes |
| :--- | :--- | :--- |
| `SUBMITTED` | `UNDER_REVIEW`, `ELIGIBLE`, `INELIGIBLE`, `WITHDRAWN`, `REJECTED` | Automated eligibility check transitions immediately after submission |
| `UNDER_REVIEW` | `ELIGIBLE`, `INELIGIBLE`, `WITHDRAWN`, `REJECTED` | Used for manual document or appeal inspection |
| `INELIGIBLE` | `UNDER_REVIEW`, `ELIGIBLE`, `WITHDRAWN`, `REJECTED` | `UNDER_REVIEW` for appeals; `ELIGIBLE` if batch policy re-eval passes |
| `ELIGIBLE` | `UNDER_REVIEW`, `INELIGIBLE`, `ALLOCATED`, `WAITLISTED`, `WITHDRAWN`, `REJECTED` | `ALLOCATED` / `WAITLISTED` can only occur via `publishDraft` |
| `WAITLISTED` | `ALLOCATED`, `WITHDRAWN` | Promoted to `ALLOCATED` when a bed vacancy is assigned by warden |
| `ALLOCATED` | *(Terminal)* | Only `SYSADMIN` may override with a mandatory reason (manual `ALLOCATED`/`WAITLISTED` assignment is blocked) |
| `REJECTED` | *(Terminal)* | Only `SYSADMIN` may override with a mandatory reason |
| `WITHDRAWN` | *(Terminal)* | Only `SYSADMIN` may override with a mandatory reason |

### Status Tracking Endpoints
- `GET /api/v1/cycles/:id/my-application` (`STUDENT`) — Returns the student's application, sanitized `statusHistory` (no internal staff notes), waitlist rank (if waitlisted), and `canWithdraw` flag.
- `POST /api/v1/cycles/:id/my-application/withdraw` (`STUDENT`) — Withdraws the student's own application (`-> WITHDRAWN`) while the cycle is `OPEN` and the application is not `ALLOCATED`.
- `GET /api/v1/cycles/:id/applications` (`WARDEN`, `CHIEF_WARDEN`, `HOSTEL_ADMIN`, `SYSADMIN`) — Supports `?status=`, `?search=`, `?page=`, `?limit=` and returns `meta.statusCounts`.
- `GET /api/v1/cycles/:id/applications/:applicationId` (`STUDENT` owner only, or staff roles) — Ownership-enforced detail retrieval.
- `PATCH /api/v1/cycles/:id/applications/:applicationId/status` (`WARDEN`, `CHIEF_WARDEN`, `HOSTEL_ADMIN`, `SYSADMIN`) — Manual status update requiring `{ status, reason }` (min 10 chars) and optional `internalNotes`; blocks direct assignment of `ALLOCATED` / `WAITLISTED`.
- `POST /api/v1/cycles/:id/applications/bulk-status` (`WARDEN`, `CHIEF_WARDEN`, `HOSTEL_ADMIN`, `SYSADMIN`) — Bulk update up to 200 applications to `UNDER_REVIEW` or `REJECTED` with one shared reason.
- **Backfill Migration**: `node scripts/backfill-application-history.cjs` backfills initial `statusHistory` entries for legacy applications.




