# Clinical deployment readiness — gap register

Red Wings is a public, fictional logistics demonstration. It is not an approved blood-bank information system, an electronic health record, or a clinical decision-support tool. Do not connect it to a live hospital or submit real donor, staff or patient information.

## Implemented demonstration controls

- Role-specific request state transitions: submitted → approved → dispatched → receipt acknowledged. Decline and cancellation are allowed before dispatch. Approval does not allocate blood or authorize clinical release.
- A dispatch records an outgoing aggregate-volume movement with a unique request link. The transaction updates the request and records the related events at the same time. A per-centre document write serializes stock mutations; MongoDB transactions require a replica set (such as Atlas).
- The API rejects invalid quantities, operations outside the actor's role or own request, and outgoing quantities above recorded stock. Submission references make retries of the same movement/request idempotent.
- Server-generated audit events record actor, entity reference, timestamp, group, volume, and action. Existing historical records before the audit feature are not retroactively reconstructed. Demo events expire with the fictional session. This is not a tamper-evident clinical audit system.
- Basic authentication throttling is per application instance; it is not a comprehensive distributed abuse-prevention system.
- No real clinical patient identifiers, screening results, compatibility logic, or expiry-based clinical release are supported.

## Extended fictional modules

- Individual-unit register: QR encodes only the unique database reference. Component, recorded collection/expiry and storage area are manually entered; unit transfer, acknowledgement, quarantine and discard histories are tracked. The register is intentionally separate from aggregate quantity records and does not establish clinical compatibility, actual screening, or release. No quantity is double-counted in aggregate balance.
- Operational activity planning: historical rolling mean and simple least-squares regression (where enough activity exists), with a four-day holdout comparison. These models are illustrative, not validated clinical demand predictions.
- Facility network: isolated demo centres and hospitals with recorded aggregate stock and request initiation. The layout is a schematic, not a geographic map or real location lookup.
- Donation camps: fictional event planning, transactional booking against capacity, cancellation and recorded attendance. Reservations do not establish donor eligibility or facilitate real appointments.

## Required before a real hospital pilot

| Area | Required validation or implementation |
|---|---|
| Governance | Facility-approved requirements, named accountable owners, qualified clinical and quality review; applicable regulatory and privacy assessment. |
| Identity and access | Private institution enrollment, verified facilities and staff, unique staff identities, least-privilege permissions, MFA/SSO, role lifecycle and revocation. Replace shared role accounts and public signup. |
| Blood product traceability | Validated reconciliation of unique donation/component identifiers with the aggregate ledger, actual product identifiers, test status, storage conditions, expiry and disposition, quarantine/recall, authenticated handoffs, controlled corrections. |
| Clinical controls | Facility-defined validated workflows for testing, compatibility, authorization and release, linked patient identification and qualified human review; no automated transfusion decisions from this demo. |
| Audit | Durable retention and protected append-only storage, access-event logging, privileged actions, export integrity, review and incident response. |
| Infrastructure | Separate private environments, monitored resilient hosting, encrypted backups and tested restore, disaster recovery, incident response and uptime requirements; do not use the public free demo as clinical infrastructure. |
| Security | Threat model, independent penetration test, dependency management, secure secret rotation, distributed rate limits, session revocation, privacy and data-minimization review. |
| Integration | Validated LIS/HIS interoperability, interface reconciliation, controlled migration, downtime workflows, reconciliation and acceptance tests. |
| Validation | Test on synthetic data first, concurrency and failure-injection tests using a replica set, acceptance testing with qualified users, change control and operational training. |

Useful background: WHO, [Quality systems for blood safety](https://www.who.int/teams/health-product-policy-and-standards/standards-and-specifications/blood-and-products-of-human-origin/quality-and-safety/quality-systems). This is a gap register, not a declaration of standards or legal compliance.

## Developer verification

Run `npm test` for server operation tests and `CI=true npm test --prefix client -- --watchAll=false --runInBand` for UI tests. These unit/smoke tests use mocks; they do not validate clinical workflows or database concurrent failure recovery. A separate replica-set test environment is needed for transaction integration testing.
