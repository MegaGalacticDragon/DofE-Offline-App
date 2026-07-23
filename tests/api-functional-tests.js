'use strict';

const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const accounts = {
  manager: [process.env.MANAGER_EMAIL || 'manager@example.com', process.env.MANAGER_PASSWORD || 'password'],
  volunteer: [process.env.VOLUNTEER_EMAIL || 'volunteer@example.com', process.env.VOLUNTEER_PASSWORD || 'password'],
  admin: [process.env.ADMIN_EMAIL || 'admin@example.com', process.env.ADMIN_PASSWORD || 'password']
};

const outputDir = path.join(__dirname, 'output');
fs.mkdirSync(outputDir, { recursive: true });
const results = [];

function add(id, test, expected, actual, pass, evidence = null) {
  results.push({ id, test, expected, actual, pass: Boolean(pass), evidence });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id}: ${test} — ${actual}`);
}

async function call(endpoint, options = {}) {
  const response = await fetch(`${BASE_URL}${endpoint}`, options);
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: response.status, body };
}

function headers(token) {
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

async function login(role, passwordOverride) {
  const [email, password] = accounts[role];
  return call('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: passwordOverride || password })
  });
}

async function main() {
  const manager = await login('manager');
  const volunteer = await login('volunteer');
  const admin = await login('admin');
  add('ST01', 'Valid Manager login', '200 with JWT', `${manager.status}`, manager.status === 200 && !!manager.body?.token);
  add('ST01B', 'Valid Volunteer login', '200 with JWT', `${volunteer.status}`, volunteer.status === 200 && !!volunteer.body?.token);
  add('ST01C', 'Valid Admin login', '200 with JWT', `${admin.status}`, admin.status === 200 && !!admin.body?.token);

  const mt = manager.body?.token;
  const vt = volunteer.body?.token;
  const at = admin.body?.token;

  const badPassword = await login('manager', 'wrong-password');
  add('ST02', 'Invalid password rejected', '401', `${badPassword.status}`, badPassword.status === 401);

  const unknown = await call('/api/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `unknown-${Date.now()}@example.com`, password: 'password' })
  });
  add('ST03', 'Unknown email rejected', '401', `${unknown.status}`, unknown.status === 401);

  const participants = await call('/api/participants', { headers: headers(mt) });
  add('FT03', 'Participants retrieved', '200 and non-empty array', `${participants.status}; count=${participants.body?.length}`, participants.status === 200 && Array.isArray(participants.body) && participants.body.length > 0);

  const stamp = Date.now();
  const attendance = await call('/api/attendance', {
    method: 'POST', headers: headers(mt),
    body: JSON.stringify({ participantId: 1, sessionName: `AUTOTEST_ONLINE_${stamp}`, status: 'Present', createdBy: accounts.manager[0] })
  });
  add('FT04', 'Online attendance created', '200/201 with ID', `${attendance.status}; id=${attendance.body?.id}`, [200,201].includes(attendance.status) && !!attendance.body?.id);

  const incident = await call('/api/incidents', {
    method: 'POST', headers: headers(mt),
    body: JSON.stringify({ participantId: 1, title: `Automated incident ${stamp}`, description: 'Synthetic automated test incident.', followUpRequired: 'No', createdBy: accounts.manager[0] })
  });
  add('FT05', 'Online incident created', '200/201 with ID', `${incident.status}; id=${incident.body?.id}`, [200,201].includes(incident.status) && !!incident.body?.id);

  const readiness = await call('/api/readiness', { headers: headers(mt) });
  add('FT06A', 'Readiness retrieved', '200 and non-empty array', `${readiness.status}; count=${readiness.body?.length}`, readiness.status === 200 && Array.isArray(readiness.body) && readiness.body.length > 0);
  if (readiness.body?.[0]) {
    const r = readiness.body[0];
    const update = await call(`/api/readiness/${r.id}`, {
      method: 'PUT', headers: headers(mt),
      body: JSON.stringify({
        kitCheck: r.kitCheck || 'Complete', navigationTraining: r.navigationTraining || 'In progress',
        routePlanning: r.routePlanning || 'In progress', emergencyContactCheck: r.emergencyContactCheck || 'Complete',
        consentStatus: r.consentStatus || 'Complete', residential: r.residential || 'Not applicable', updatedBy: accounts.manager[0]
      })
    });
    add('FT06B', 'Readiness updated', '200', `${update.status}`, update.status === 200);
  }

  const duplicateSession = `AUTOTEST_DUP_${stamp}`;
  await call('/api/attendance', { method: 'POST', headers: headers(mt), body: JSON.stringify({ participantId: 1, sessionName: duplicateSession, status: 'Present', createdBy: accounts.manager[0] }) });
  const duplicateId = stamp + 100;
  const duplicate = await call('/api/sync', {
    method: 'POST', headers: headers(mt),
    body: JSON.stringify({ records: [{ localId: duplicateId, type: 'attendance', participantId: 1, sessionName: duplicateSession, status: 'Present', createdBy: accounts.manager[0] }] })
  });
  const duplicatePass = duplicate.status === 200 && duplicate.body?.conflicts?.length === 0 && duplicate.body?.synced?.includes(duplicateId);
  add('ID04', 'Identical attendance handled without conflict', '0 conflicts and local ID handled', JSON.stringify(duplicate.body), duplicatePass);

  const conflictSession = `AUTOTEST_CONFLICT_${stamp}`;
  await call('/api/attendance', { method: 'POST', headers: headers(mt), body: JSON.stringify({ participantId: 1, sessionName: conflictSession, status: 'Present', createdBy: accounts.manager[0] }) });
  const localId = stamp + 200;
  const conflictSync = await call('/api/sync', {
    method: 'POST', headers: headers(mt),
    body: JSON.stringify({ records: [{ localId, type: 'attendance', participantId: 1, sessionName: conflictSession, status: 'Absent', createdBy: accounts.manager[0] }] })
  });
  const conflictPass = conflictSync.status === 200 && conflictSync.body?.conflicts?.some(c => Number(c.localId) === localId);
  add('FT12', 'Different attendance creates conflict', 'Matching conflict returned', JSON.stringify(conflictSync.body), conflictPass);

  const conflictList = await call('/api/conflicts', { headers: headers(mt) });
  const conflict = Array.isArray(conflictList.body) ? conflictList.body.find(c => Number(c.localId) === localId) : null;
  add('FT12B', 'Conflict visible to Manager', 'Matching conflict in list', conflict ? `id=${conflict.id}` : 'missing', conflictList.status === 200 && !!conflict);
  if (conflict) {
    const resolved = await call(`/api/conflicts/${conflict.id}/resolve`, {
      method: 'PUT', headers: headers(mt),
      body: JSON.stringify({ resolution: 'Keep server value', resolvedBy: accounts.manager[0] })
    });
    add('FT13', 'Manager resolves conflict', '200 and Resolved', `${resolved.status}; ${resolved.body?.status}`, resolved.status === 200 && resolved.body?.status === 'Resolved');
  }

  const missingJwt = await call('/api/conflicts');
  add('ST04', 'Missing JWT rejected', '401', `${missingJwt.status}`, missingJwt.status === 401);
  const invalidJwt = await call('/api/conflicts', { headers: headers('invalid.jwt.value') });
  add('ST05', 'Invalid JWT rejected', '401', `${invalidJwt.status}`, invalidJwt.status === 401);
  const volunteerConflicts = await call('/api/conflicts', { headers: headers(vt) });
  add('ST06', 'Volunteer blocked from conflicts', '403', `${volunteerConflicts.status}`, volunteerConflicts.status === 403);
  const volunteerAudit = await call('/api/audit-logs', { headers: headers(vt) });
  add('ST07', 'Volunteer blocked from audit logs', '403', `${volunteerAudit.status}`, volunteerAudit.status === 403);
  const managerUsers = await call('/api/users', { headers: headers(mt) });
  add('ST08', 'Manager blocked from user management', '403', `${managerUsers.status}`, managerUsers.status === 403);

  const email = `autotest-${stamp}@example.com`;
  const createdUser = await call('/api/users', {
    method: 'POST', headers: headers(at),
    body: JSON.stringify({ name: 'Automated Test Volunteer', email, password: 'Password123!', role: 'volunteer' })
  });
  add('FT16', 'Admin creates user', '201 with ID and no hash', `${createdUser.status}; id=${createdUser.body?.id}`, createdUser.status === 201 && !!createdUser.body?.id && !('password_hash' in (createdUser.body || {})));

  const newLogin = await call('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'Password123!' }) });
  add('FT17', 'Created user can log in', '200 and volunteer role', `${newLogin.status}; role=${newLogin.body?.role}`, newLogin.status === 200 && newLogin.body?.role === 'volunteer');

  const duplicateUser = await call('/api/users', { method: 'POST', headers: headers(at), body: JSON.stringify({ name: 'Duplicate', email, password: 'Password123!', role: 'volunteer' }) });
  add('FT18', 'Duplicate user email rejected', '409', `${duplicateUser.status}`, duplicateUser.status === 409);

  const audit = await call('/api/audit-logs', { headers: headers(mt) });
  const actions = new Set(Array.isArray(audit.body) ? audit.body.map(x => x.action) : []);
  const required = ['CREATE_ATTENDANCE','CREATE_INCIDENT','UPDATE_READINESS','CONFLICT_DETECTED','CONFLICT_RESOLVED','CREATE_USER'];
  const missing = required.filter(x => !actions.has(x));
  add('AT01', 'Required audit actions present', 'All expected actions', missing.length ? `Missing ${missing.join(', ')}` : 'All present', audit.status === 200 && missing.length === 0);

  const passed = results.filter(x => x.pass).length;
  const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, total: results.length, passed, failed: results.length - passed, passRatePercent: Number((passed / results.length * 100).toFixed(2)), results };
  const out = path.join(outputDir, 'api-functional-results.json');
  fs.writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(`\nResults saved to ${out}`);
  console.log(`Passed ${report.passed}/${report.total} (${report.passRatePercent}%)`);
  process.exitCode = report.failed ? 1 : 0;
}

main().catch(error => { console.error(error); process.exitCode = 1; });
