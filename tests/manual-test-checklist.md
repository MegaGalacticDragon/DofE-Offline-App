# Browser, Offline, Accessibility and User-Test Checklist

## Offline and persistence
Record Pass/Fail, date, browser version and a screenshot for each test.

1. Visit all core pages online and confirm the service worker is active.
2. Switch Chrome DevTools Network to **Offline** and refresh Dashboard, Attendance, Incidents and Readiness.
3. Create a unique attendance record offline; confirm it appears in IndexedDB `dofeOfflineDb/syncQueue`.
4. Create a synthetic incident offline; confirm it appears in the queue.
5. Refresh the page; both records must remain.
6. Close the tab and reopen it offline; both records must remain.
7. Close Chrome completely and reopen it offline; both records must remain.
8. Restore connectivity; confirm the queue clears, records appear in MySQL and audit events are created.
9. Create online attendance `Present`, then the same participant/session offline as `Absent`; reconnect and confirm exactly one conflict.
10. Resolve one conflict with **Keep Server Value** and another with **Accept Offline Value**.
11. Clear site data while a record is pending; confirm it is deleted and report this as a limitation.

## Role-access matrix
Test the UI and direct API request for each role.

| Operation | Volunteer | Manager | Admin |
|---|---:|---:|---:|
| View participants | Allow | Allow | Allow |
| Record attendance | Allow | Allow | Allow |
| Submit incident | Allow | Allow | Allow |
| Update readiness | Deny/limited | Allow | Allow |
| View audit logs | Deny | Allow | Allow |
| View conflicts | Deny | Allow | Allow |
| Resolve conflicts | Deny | Allow | Allow |
| View/create users | Deny | Deny | Allow |

## Lighthouse and WAVE
Run on Login, Dashboard, Attendance, Incidents, Readiness, Conflicts and Users. Record Lighthouse accessibility score, WAVE errors and contrast errors.

## Manual accessibility
Check keyboard access, visible focus, form labels, heading order, 200% zoom, understandable errors, text in addition to colour, and meaningful button labels.

## Adult user task testing
Use synthetic data and 3–5 adult testers if possible. Record success without help, success with help, failure, completion time, errors and comments for:

1. Login and identify role.
2. Find a participant.
3. Record online attendance.
4. Create an offline incident.
5. Identify pending-sync state.
6. Reconnect and confirm sync.
7. Manager/Admin: interpret and resolve a conflict.
8. Admin: create a Volunteer account.

Calculate: `successful tasks / attempted tasks × 100`.
