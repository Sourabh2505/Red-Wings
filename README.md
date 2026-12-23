# Red Wings

**Live Demo:** [Open Red-Wings](https://red-wings-m3tm.onrender.com/)

**Source Code:** [GitHub Repository](https://github.com/Sourabh2505/Red-Wings)

The live site is a portfolio demonstration. Use fictional `@example.test` accounts and no real patient or medical data. Free hosting may take around a minute to wake after inactivity.

A full-stack blood donation and blood bank inventory management application.

## Explore the interactive demo

Click **Launch live demo** (no registration required). Switch between blood centre, hospital and donor roles using the workspace selector. Each launch creates a separate fictional network with seeded inventory, transactions and blood requests that expire after 24 hours. Record new donations/issues, submit and review hospital requests, browse searchable directories and export filtered transaction CSVs. Request approval tracks intent only; it does not reserve stock. Explicit dispatch records an outgoing movement atomically and the hospital can acknowledge receipt. Requests have logistics priority, searchable details and event histories.

## Overview

- Role-based registration, login and protected dashboards
- Blood donation and inventory tracking
- Hospital, donor and organization management
- Inventory analytics and administration

## Operations and safety controls

- Transactional stock checks and outgoing movement recording with a linked request reference and audit event.
- Server-enforced request states, role authorization, and duplicate submission handling.
- Searchable audit history and CSV exports, work queue, dispatch/receipt acknowledgment, and request details.
- Bounded authentication throttling and no-store API responses.

This remains a fictional, aggregate-volume logistics demo, **not** a validated clinical blood-product tracking or transfusion system. Read the [production readiness gap register](docs/production-readiness.md) before considering a private clinical pilot.

## Extended interactive modules

1. **Unit register:** Unique QR reference, component, manually recorded collection/expiry dates, storage area, separate fictional unit transfer and status history, filters and CSV. This register does not alter the aggregate-volume ledger.
2. **Activity planning:** 28-day recorded volumes, 7-day rolling-mean projection, optional least-squares linear trend and holdout MAE comparison when enough data exists. Not a validated clinical demand model.
3. **Facility network:** Isolated fictional centres and hospitals, interactive schematic, recorded group balances, request initiation. Not a geographic map.
4. **Donation camps:** Centres create events and close registration; donors book/cancel; transactional capacity checks, roster and attendance updates. Not real appointments or donor eligibility screening.

5. **Activity alerts:** Workspace-scoped audit activity, 45-second visible-tab refresh and session-based read markers (not push notifications).
6. **PDF reports:** Download a paginated workspace snapshot for the selected period; loaded record limits are disclosed in the report.
7. **Mobile app manifest:** Branded installable metadata, offline notice, and network-only workspace/API access. Installation depends on browser support; no offline clinical operations.
8. **Dark mode:** Persistent appearance toggle in the workspace.

Use a fresh live demo to explore the seeded records for these modules.

## Technology stack

React, Redux Toolkit, Node.js, Express, MongoDB and Mongoose.

## Local setup

Install Node.js 22+ and configure a MongoDB replica set (Atlas supports transactions). In the repository root, install backend dependencies with `npm ci` and create a local `.env` file with `MONGO_URL`, `JWT_SECRET` and optionally `PORT` (defaults to 8080). Start the backend with `npm start`.

In a separate terminal, change to `client`, run `npm ci`, and configure `REACT_APP_BASEURL` in `client/.env` to point to the backend (for example, `http://localhost:8080/api/v1`). Run `npm start` to start the React client.

Keep database credentials and JWT secrets out of version control. Run `npm test` and `CI=true npm test --prefix client -- --watchAll=false --runInBand` for automated operation and UI tests.

The original project package metadata and application architecture are preserved.

## Render portfolio deployment

The repository includes a `render.yaml` Blueprint for a single free Node web service in Singapore. Express serves the built React client and `/api/v1` on the same origin. Render generates `JWT_SECRET`; supply `MONGO_URL` as a secret in the Render dashboard, using a dedicated Atlas test database. Allowlist only the service's documented outbound IP ranges. The `/health` endpoint verifies MongoDB connectivity.

The public deployment runs in demo mode: use fictional names and `@example.test` email addresses and unique demo-only passwords. Public admin registration is disabled. Do not enter real patient, donor, medical, or personal data. This educational application has not undergone a clinical or production security audit.
