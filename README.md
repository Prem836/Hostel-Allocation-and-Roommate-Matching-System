# Policy-Driven Hostel Allocation Engine with Roommate Compatibility Matching (P03)

An institutional hostel room allocation, application lifecycle tracking, and roommate compatibility matching platform built with **Next.js 14 (App Router)**, **React 18**, **Tailwind CSS 3.4**, **Framer Motion 11**, **Node.js + Express**, **MongoDB (Replica Set)**, and **BullMQ + Redis**.

---

## Key Features & Modules

- **M1 — Inventory & Cycle Management (`/inventory`)**: Provision hostels (`MALE`, `FEMALE`, `COED`), blocks/wings, floors, accessible rooms, and beds; manage allocation cycle windows (`DRAFT`, `OPEN`, `FROZEN`, `REVIEW`, `PUBLISHED`).
- **M2 — Student Intake & Preferences (`/student/apply`, `/questionnaire`)**: Submit academic standing (CGPA, campus distance, fee clearance, disciplinary status), rank gender-eligible hostel preferences, and record living-habit survey traits.
- **M3 — Automated Eligibility Engine**: Validates policy rules on submission and batch evaluation with transparent rejection/ineligibility reasons recorded on application history.
- **M4 & M5 — Encrypted Compatibility Survey**: Consent-gated lifestyle preferences encrypted with AES-256-GCM at rest (`DATA_ENCRYPTION_KEY`); computes aggregate roommate alignment without disclosing individual roommate answers.
- **M6 — Deterministic Allocation Worker**: Seeded tie-breaking and weighted scoring (`PREFERENCE_WEIGHT = 0.6`, `COMPATIBILITY_WEIGHT = 0.4`, `+15` partial-room consolidation bonus) with strict invariant checks.
- **M7 & M8 — Warden Desk & Waitlist Management (`/warden/floor-map`, `/warden/applications`)**: Review drafts bed-by-bed, execute audited bed reassignments/overrides, promote waitlisted candidates into vacant beds, manage applicant appeals (`UNDER_REVIEW`, `ELIGIBLE`, `REJECTED`), approve drafts, and publish results.
- **M9 — Publication, Official Slips & Analytics (`/student/status`, `/student/result`, `/admin/analytics`)**: Live status stepper (`Submitted` → `Eligibility` → `Allocation` → `Published`), 30-second tab-aware polling, print-ready & downloadable PDF allotment slips with verification codes, and building occupancy/preference analytics.

---

## Frosted-Glass Campus UI (`/client`)

- **Photographic Backdrop & Dual Themes**: [PhotoBackground.tsx](client/src/components/PhotoBackground.tsx) renders a full-viewport campus backdrop with a contrast scrim and slow GPU-only zoom (disabled under `prefers-reduced-motion`). Dark mode is the default alongside a pre-paint `localStorage`-persisted light theme toggle (`Dark` / `Light`).
  - **Customizing the Campus Photo**: Replace `client/public/images/campus-bg.webp` (`1920px` desktop, `< 250 KB`) and `client/public/images/campus-bg-mobile.webp` (`768px` mobile). A solid theme gradient fallback activates automatically if an image fails to load.
- **Glass System & UI Library (`client/src/components/ui/`)**: Reusable `.glass-panel`, `.glass-strong`, and `.glass-pill` surfaces paired with `Button`, `Card`, `Badge`, `Modal` (Esc + focus trap), `Stepper`, `StatCard`, `Tabs`, `Skeleton`, `EmptyState`, `Toast`, and form controls (`Input`, `Select`, `Textarea`).
- **Print-Safe Allotment Slip**: `@media print` in `client/src/app/globals.css` strips the background photo/glass layers and prints `#printable-allotment-slip` in high-contrast black ink on white paper.

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+
- MongoDB (Replica Set) & Redis (local or via Docker)

### 2. Environment Setup
```bash
cp server/.env.example server/.env
# Configure MONGO_URI, REDIS_URL / REDIS_HOST, JWT_SECRET, DATA_ENCRYPTION_KEY, CORS_ORIGIN
```

### 3. Start Infrastructure (Optional Docker)
```bash
docker compose up -d
```

### 4. Install, Run & Verify
```bash
npm install
npm run dev              # Runs Express API (:5000) + Next.js client (:3000)
npm run build            # Compiles server TS + Next.js production client build
npm run test:server      # Runs Jest server integration & lifecycle test suites
```

---

## Security & Environment Notes

- **Never Commit `.env`**: Environment files contain database credentials and encryption keys and are excluded by `.gitignore`.
- **Production Secret Validation**: In `NODE_ENV=production`, the server validates that `JWT_SECRET` is at least 32 characters and `DATA_ENCRYPTION_KEY` is a 64-character hex string (32 bytes), rejecting default placeholders at startup:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- **Encryption Key Rotation Notice**: Rotating `DATA_ENCRYPTION_KEY` renders previously encrypted student lifestyle responses unreadable at rest; students must re-submit roommate questionnaires after rotation.
- **Client Session Token Storage**: JWT tokens are stored in `localStorage` to support decoupled deployments (e.g., Vercel + Render) without cross-origin cookie blockers.

---

## Allocation Engine Logic & Hard Constraints

- **Deterministic Seeded Tie-Breaking**: Applicants are indexed stably by MongoDB ObjectId string, assigned one pre-drawn pseudo-random tiebreak value via `seedrandom(seed)`, and sorted by `CGPA desc`, `distanceFromCampusKm desc`, and tiebreaker key for reproducible allocation drafts.
- **Preference & Compatibility Scoring**:
  $$\text{Score} = (0.6 \times \text{preferenceScore}) + (0.4 \times \text{roomCompatibility})$$
  Empty rooms start at a baseline compatibility of `50`; compatible partially filled rooms receive a `+15` consolidation bonus.
- **Hard Invariants (Verified Post-Draft)**:
  1. **Gender Isolation**: `MALE` applicants place into `MALE`/`COED` hostels; `FEMALE` applicants place into `FEMALE`/`COED` hostels; `OTHER` applicants place exclusively into `COED` hostels (waitlisted with an explicit notice if no COED bed is vacant). Client preference selection also filters hostels to gender-eligible options.
  2. **Bed Capacity & Uniqueness**: Strictly one student per bed; zero double bookings.
  3. **Accessibility**: Students with `isAccessibleNeed: true` or `isAccessibleRequired: true` are assigned only to accessible rooms.
  4. **Quota Limits**: Cycle-level per-hostel quotas (`cycle.quotas`) are enforced as hard caps.

---

## Application Status Tracking & Lifecycle

Every status change passes through `ApplicationStatusService.transition(...)`, which validates `canTransition(from, to)`, appends to `statusHistory`, writes an immutable `AuditEntry`, and creates an in-app notification. Students never see `ALLOCATED` or `WAITLISTED` while an allocation draft is still `DRAFT` or `APPROVED` — final statuses publish transactionally on **Publication** or waitlist promotion.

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
| `SUBMITTED` | `UNDER_REVIEW`, `ELIGIBLE`, `INELIGIBLE`, `WITHDRAWN`, `REJECTED` | Automated eligibility check runs immediately after submission |
| `UNDER_REVIEW` | `ELIGIBLE`, `INELIGIBLE`, `WITHDRAWN`, `REJECTED` | Manual document or appeal inspection |
| `INELIGIBLE` | `UNDER_REVIEW`, `ELIGIBLE`, `WITHDRAWN`, `REJECTED` | `UNDER_REVIEW` for appeals; `ELIGIBLE` if batch re-eval passes |
| `ELIGIBLE` | `UNDER_REVIEW`, `INELIGIBLE`, `ALLOCATED`, `WAITLISTED`, `WITHDRAWN`, `REJECTED` | `ALLOCATED` / `WAITLISTED` occur only via draft publication |
| `WAITLISTED` | `ALLOCATED`, `WITHDRAWN` | Promoted to `ALLOCATED` when a warden assigns a vacant bed |
| `ALLOCATED` | *(Terminal)* | `SYSADMIN` override with mandatory reason only |
| `REJECTED` | *(Terminal)* | `SYSADMIN` override with mandatory reason only |
| `WITHDRAWN` | *(Terminal)* | `SYSADMIN` override with mandatory reason only |

### Status Endpoints & Backfill
- `GET /api/v1/cycles/:id/my-application` (`STUDENT`) — Returns status, sanitized `statusHistory`, waitlist rank, and `canWithdraw`.
- `POST /api/v1/cycles/:id/my-application/withdraw` (`STUDENT`) — Withdraws own application while cycle is `OPEN` and application is not `ALLOCATED`.
- `GET /api/v1/cycles/:id/applications` (`WARDEN`, `CHIEF_WARDEN`, `HOSTEL_ADMIN`, `SYSADMIN`) — Supports `?status=`, `?search=`, `?page=`, `?limit=`.
- `PATCH /api/v1/cycles/:id/applications/:applicationId/status` (`WARDEN`, `CHIEF_WARDEN`, `HOSTEL_ADMIN`, `SYSADMIN`) — Manual status update (`reason` >= 10 chars); blocks manual `ALLOCATED`/`WAITLISTED`.
- `POST /api/v1/cycles/:id/applications/bulk-status` (`WARDEN`, `CHIEF_WARDEN`, `HOSTEL_ADMIN`, `SYSADMIN`) — Bulk update up to 200 items to `UNDER_REVIEW` or `REJECTED`.
- **Backfill Migration**: `node server/scripts/backfill-application-history.cjs` backfills initial `statusHistory` entries for legacy applications.
