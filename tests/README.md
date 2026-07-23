# DofE Dissertation Test Pack

This pack produces genuine Chapter 6 evidence from the running application. It does not invent results.

## Preparation
1. Start MySQL.
2. Start the app with `npm run dev`.
3. Confirm `http://localhost:3000` opens.
4. Confirm Manager, Volunteer and Admin test accounts exist.

Copy this folder into the project as `tests`, then run:

```bash
node tests/api-functional-tests.js
node tests/performance-tests.js
node tests/db-security-check.js
```

Generated outputs are saved under `tests/output`.

The browser-only tests in `manual-test-checklist.md` must still be run manually because Node cannot truthfully measure service-worker offline loading, IndexedDB persistence after closing Chrome, Lighthouse/WAVE scores or human usability.

Optional environment variables: `BASE_URL`, `MANAGER_EMAIL`, `MANAGER_PASSWORD`, `VOLUNTEER_EMAIL`, `VOLUNTEER_PASSWORD`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
