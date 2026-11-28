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



