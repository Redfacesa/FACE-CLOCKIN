# Clok It — Product Doctrine and Engineering Specification

**Status:** Official product direction (locked)  
**Implementation:** Not authorised by this document. Spec first. Build only when explicitly approved.  
**Site:** tryclockin.co.za  
**Product:** Clok It  
**Company:** Red Face (Pty) Ltd  
**Last locked:** 2026-12-01

---

## 1. Product positioning and commercial boundaries

### Positioning

Clok It is an **identity-powered proof-of-action platform**.

> The right person. The right permission. The right action. Verifiable evidence.

It is not merely an attendance app with facial recognition. Attendance is the foundation and first revenue surface, not the whole product.

### Commercial product families

| Family | Priority | Responsibility |
| --- | --- | --- |
| **Clok It Workforce** | First | People, shifts, assignments, projects, job tracking, operational reports |
| **Clok It Access** | Second | Visitors, contractors, restricted areas, multi-site permissions, event credentials |
| **Clok It Verify** | Third | Asset custody, handovers, approvals, completion records, auditable responsibility |

These are product families on **one platform**, not three separate applications.

### Verification architecture

**Hybrid by design:** face, QR, NFC, and PIN.  
Face is a high-assurance option, not the only door. Non-biometric methods remain first-class for consent refusal, queues, minors, and low-risk zones.

### Deployment model

- **Self-service** for simple Workforce.
- **Professionally managed** setup for Access, Verify, multi-site, and complex configuration (current commercial setup package).

### Hard commercial boundaries (do not build yet)

- Universal cross-company facial identification or search.
- Facial payment authentication.
- Replacing hospital clinical systems or determining clinical authorisation.
- Examination systems for minors without a dedicated consent and alternative-path design.
- Competing as a pure consumer ticketing brand by “face at the gate” alone.
- Treating Verify as a legally compliant electronic signature product.

### Privacy and law

Biometric information is special personal information under POPIA. Facial embeddings are sensitive even when original photographs are not retained. Every design must assume tenant isolation, purpose limitation, retention controls, security assessment, and explicit consent where required.

---

## 2. Three product families and their responsibilities

### Clok It Workforce

- Employee and contractor identity within a tenant.
- Clock-in / clock-out, shifts, lateness, overtime.
- Assignments and project/job time.
- Station, face, QR, NFC, PIN verification for workforce actions.
- Branded company reports and notifications.

### Clok It Access

- Visitors and temporary credentials.
- Zone and site permissions with time windows.
- Re-entry, revocation, capacity and presence awareness.
- Event crews, VIP, vendors, security as permissioned roles (event template, not a separate product).
- Face optional at high-assurance gates; QR/NFC primary for volume.

### Clok It Verify

- Asset and equipment custody / handovers.
- Manager or customer approvals as authorised action records.
- Job completion linked to evidence and outcome.
- Qualification checks only via trusted issuer integrations (later).

---

## 3. Multi-tenant identity and permission architecture

### Non-negotiables

1. **Tenant isolation.** Company A must never search or match against Company B’s biometric templates or identity records.
2. **Common engine, separate data.** Shared code and matching algorithms; separate stores, keys, and retention per tenant.
3. **Identity ≠ global person ID.** A person enrolled at two companies has two tenant-local identity records unless a future explicit federated model is designed and consented.
4. **Permissions are first-class.** Authorisation is evaluated as `who + where + when + what action`, not only “are they an employee.”
5. **Hybrid credentials.** Face templates, NFC tokens, QR tokens, and PINs attach to the same tenant identity subject.

### Logical components

- **Tenant** — company / organisation boundary.
- **Subject** — person record inside a tenant (employee, contractor, visitor, guest).
- **Credential** — face template, NFC, QR, PIN, or future digital credential.
- **Role / Permission set** — what the subject may do.
- **Site / Zone** — where they may do it.
- **Station** — physical or digital endpoint that performs verification.

### Performance contract for identity

- Do not download every employee face template for every scan as the primary path.
- Use indexed, tenant-scoped similarity search (or equivalent) with measured latency as enrolment grows.
- Failed match must never present the previous subject’s identity as success.
- Preserve the existing face UX: red tracking pointers while detecting, green on clear recognition; refine responsiveness, do not replace the detection language without explicit approval.

---

## 4. Assignment, Action, Evidence, and Approval data model

Phase 4 foundation. These are **one connected operational record**, not isolated features.

### Core entities

#### Assignment

What someone is expected to do.

| Field (logical) | Meaning |
| --- | --- |
| `id` | Stable assignment id |
| `tenant_id` | Owning company |
| `subject_id` | Assigned person (nullable until claimed) |
| `type` | e.g. `job`, `project_task`, `visit`, `shift`, `custody` |
| `reference` | External or human job/project code |
| `site_id` / `zone_id` | Optional location scope |
| `window_start` / `window_end` | Optional validity window |
| `status` | `draft`, `open`, `in_progress`, `awaiting_approval`, `completed`, `cancelled` |
| `metadata` | Tenant-safe structured details |

#### Action

A verified attempt or step against an assignment (or a free-standing workforce action such as clock-in).

| Field (logical) | Meaning |
| --- | --- |
| `id` | Action id |
| `tenant_id` | Owning company |
| `assignment_id` | Optional link |
| `subject_id` | Who performed it |
| `kind` | e.g. `clock_in`, `clock_out`, `job_start`, `job_end`, `zone_enter`, `handover`, `approval` |
| `method` | `face`, `qr`, `nfc`, `pin`, `hybrid` |
| `station_id` | Where verification happened |
| `occurred_at` | Event time |
| `result` | `accepted`, `rejected`, `pending` |
| `permission_snapshot` | What permission was evaluated at the time |

#### Evidence

Supporting proof attached to an action or assignment.

| Field (logical) | Meaning |
| --- | --- |
| `id` | Evidence id |
| `tenant_id` | Owning company |
| `action_id` / `assignment_id` | Parent |
| `kind` | e.g. `timestamp`, `geo`, `photo`, `note`, `equipment_ref`, `signature_capture` |
| `object_key` / `payload_ref` | Stored artefact or structured payload |
| `captured_at` | When captured |
| `captured_by` | Subject or system |

#### Approval

An authorised confirmation that advances or closes work.

| Field (logical) | Meaning |
| --- | --- |
| `id` | Approval id |
| `tenant_id` | Owning company |
| `assignment_id` / `action_id` | Target |
| `approver_subject_id` | Who approved |
| `method` | Verification method used to approve |
| `decision` | `approved`, `rejected`, `requested_changes` |
| `decided_at` | When |
| `note` | Optional |

#### Outcome

Derived business state written as an event, not a silent overwrite of history.

Examples: assignment `completed`, payroll-ready hours rolled up, access revoked, custody transferred, report row generated.

### Canonical example

Technician completes a customer installation:

1. **Assignment** — installation job assigned to technician.  
2. **Action** — technician starts the job with an approved verification method.  
3. **Evidence** — time, location, equipment reference, installation photographs.  
4. **Approval** — customer or supervisor confirms completion.  
5. **Outcome** — job marked completed and included in operational reporting.

---

## 5. Audit history and record immutability

1. **Append-only audit log.** Corrections are new events that reference prior events. Do not silently rewrite historical evidence.
2. Every accepted Action, Evidence artefact registration, Approval, permission change, and Outcome emits an audit event.
3. Audit events include `tenant_id`, actor, subject, entity refs, timestamp, method, and opaque correlation id.
4. Soft-delete of operational UI state is allowed; the audit trail of what happened remains.
5. Retention and erasure requests follow POPIA process: document legal basis, scope deletions carefully, and record the erasure event itself.

---

## 6. API and event relationships

### Principles

- External and internal APIs speak in **Assignment / Action / Evidence / Approval / Outcome** terms once Phase 4 lands.
- Existing clock and identify endpoints remain stable during migration; new capabilities wrap or extend them rather than forking identity.
- Domain events (logical): `assignment.created`, `action.accepted`, `evidence.attached`, `approval.decided`, `outcome.recorded`, `permission.changed`, `credential.revoked`.

### Relationship rules

- An Action may exist without an Assignment (legacy clock-in).
- An Assignment becomes meaningful when Actions attach to it.
- Evidence never floats without a tenant parent Action or Assignment.
- Approval without a verifiable method is not a Verify-grade approval.
- Outcomes reference the chain that justified them.

---

## 7. Reporting and branded communication requirements

1. Central template engine for HTML email and future PDF reports.
2. Clok It owns layout quality; each tenant can apply logo, name, colours, and contact details.
3. Transactional mail: verification, approvals, onboarding, access changes, job updates.
4. Reports: attendance, project/job time, exceptions, access logs, custody, approvals.
5. Every mailer and report includes plain-text fallback where email is used.
6. Product name in customer communication is **Clok It**; site remains tryclockin.co.za; legal entity remains Red Face (Pty) Ltd.

---

## 8. Migration considerations for the existing application

### Preserve

- Working face registration and recognition UX (red/green pointers, multi-angle capture, liveness/PAD contract already accepted).
- Station / kiosk clock flow (face, QR, NFC, PIN).
- Company signup, Paystack setup gate, Red Face complimentary accounts.
- Tenant-scoped employees, stations, attendance records.

### Evolve

- Treat current attendance punches as Actions of kind `clock_in` / `clock_out` (with or without Assignment).
- Introduce Assignments without forcing every punch to require a job on day one.
- Add permissions and zones without breaking single-site Workforce customers.
- Move reporting and mail through the branded template engine.

### Do not

- Destabilise face matching to chase new modules.
- Create a second identity store per module.
- Backfill fake Approvals onto historical punches.

---

## 9. Acceptance criteria and performance requirements

### Platform acceptance (direction-level)

- [ ] A feature request can be mapped to Workforce, Access, or Verify, or rejected as out of bounds.
- [ ] Every new capability states which of Assignment / Action / Evidence / Approval / Outcome it touches.
- [ ] Biometric data remains tenant-isolated; no cross-tenant match path exists.
- [ ] At least one non-biometric verification path remains available for workforce clocking.
- [ ] Audit trail for sensitive actions is append-only.

### Face / identity performance (engineering gates before scale claims)

- [ ] Registration still produces protected templates, not a long-term gallery of raw photos as the primary store.
- [ ] Recognition latency is benchmarked at 100, 1,000, and 5,000 templates per tenant (targets set at implementation kickoff).
- [ ] False accept must not present another enrolled subject’s identity.
- [ ] Existing detection pointer behaviour remains unless a dedicated UX change is approved.

### Phase 4 gate (when implementation is explicitly authorised)

- [x] Schema and APIs for Assignment, Action, Evidence, Approval ship together as a connected record.
- [x] Example job flow (assign → start → evidence → approve → complete) works end to end for one tenant.
- [x] Historical attendance continues to work without requiring Assignments.
- [x] Reports can attribute time to Assignment where present.

---

## Engineering roadmap (reference only; not a build authorisation)

| Phase | Establish |
| --- | --- |
| 1 | Stabilise facial recognition and registration |
| 2 | Scalable tenant-isolated identity verification infrastructure |
| 3 | Company administration interface + branded mail/PDF reports |
| 4 | Configurable Assignment / Action / Evidence / Approval / Outcome |
| 5 | Permissions, access, visitors, asset custody |
| 6 | Industry templates |
| 7 | External integrations and multi-site enterprise deployments |
| 8 | Workforce Trust Ops: visible append-only audit, opt-in ops alerts, POPIA consent / retention / erasure |
| 9 | Access Presence Ops: zone exit, live occupancy, capacity limits, presence API/webhooks |

---

## Decision log

| Date | Decision |
| --- | --- |
| 2026-12-01 | Adopt identity-powered proof-of-action positioning |
| 2026-12-01 | Lock Workforce / Access / Verify product families |
| 2026-12-01 | Lock hybrid verification and dual deployment model |
| 2026-12-01 | Require connected operational record for Phase 4 |
| 2026-12-01 | Require append-only audit with corrective events |
| 2026-12-01 | Doctrine locked; implementation not auto-authorised |
| 2026-12-01 | Phase 1 started: face match-once ticket, enroll consent enforced server-side, face method flag fix, matcher tests + gallery latency bench |
| 2026-12-01 | Phase 2 started: Vectorize index `clokit-faces`, pose column, center-first D1 fallback, tenant-filtered candidate query |
| 2026-12-01 | Phase 3 completed: payment receipt mail, admin branding, branded reports email |
| 2026-12-01 | Phase 4 authorised and started: connected Assignment / Action / Evidence / Approval / Outcome with clock dual-write and Jobs desk |
| 2026-12-01 | Phase 5 authorised and started: sites/zones, visitor QR access, permission engine, asset custody |
| 2026-12-01 | Phase 6 authorised and started: industry starter packs (roles, zones, draft jobs, assets, payroll defaults) |
| 2026-12-01 | Phase 7 authorised and started: station site linkage, site-filtered attendance API/reports, outbound signed webhooks |
| 2026-12-01 | Phase 7 follow-on: assignment site_id, rotatable company API keys, billing receipt panel (email resend; no upload portal) |
| 2026-12-01 | UX hardening: shift start/end + roster pickers, branded PDF parity, landing how-it-works, privacy/capacity docs, mobile app shell |
| 2026-12-01 | Phase 8 authorised and started: Audit trail UI + corrective events, opt-in clock/late/approval mail alerts, face consent withdraw + erasure + retention settings |
| 2026-12-01 | Phase 9 authorised and started: zone_exit + presence board, zone capacity, access.zone_exit webhooks, GET /api/v1/presence, face-bench latency gates |

---

*This document is the reference point for every new Clok It feature and developer instruction. If a proposal conflicts with this doctrine, change the proposal or explicitly amend this document.*
