'use strict';

const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const EMAIL = process.env.MANAGER_EMAIL || 'manager@example.com';
const PASSWORD = process.env.MANAGER_PASSWORD || 'password';
const outputDir = path.join(__dirname, 'output');
fs.mkdirSync(outputDir, { recursive: true });

async function timed(endpoint, options = {}) {
  const start = performance.now();
  const response = await fetch(`${BASE_URL}${endpoint}`, options);
  const text = await response.text();
  const durationMs = Number((performance.now() - start).toFixed(2));
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: response.status, durationMs, body };
}

function headers(token) { return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }; }
function median(values) {
  const sorted = [...values].sort((a,b) => a-b);
  const m = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[m] : Number(((sorted[m-1] + sorted[m]) / 2).toFixed(2));
}
function average(values) { return Number((values.reduce((a,b) => a+b, 0) / values.length).toFixed(2)); }

async function repeat(name, operation) {
  const runs = [];
  for (let i = 0; i < 5; i += 1) runs.push(await operation(i));
  const values = runs.map(x => x.durationMs);
  return { name, runs: values, medianMs: median(values), averageMs: average(values), minMs: Math.min(...values), maxMs: Math.max(...values), statuses: runs.map(x => x.status) };
}

async function main() {
  const login = await timed('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) });
  if (login.status !== 200 || !login.body?.token) throw new Error(`Login failed: HTTP ${login.status}`);
  const token = login.body.token;
  const stamp = Date.now();

  const measurements = [];
  measurements.push(await repeat('Dashboard HTML GET', () => timed('/dashboard.html')));
  measurements.push(await repeat('Participants API GET', () => timed('/api/participants', { headers: headers(token) })));
  measurements.push(await repeat('Readiness API GET', () => timed('/api/readiness', { headers: headers(token) })));
  measurements.push(await repeat('Conflicts API GET', () => timed('/api/conflicts', { headers: headers(token) })));
  measurements.push(await repeat('Audit logs API GET', () => timed('/api/audit-logs', { headers: headers(token) })));
  measurements.push(await repeat('Online attendance POST', i => timed('/api/attendance', {
    method: 'POST', headers: headers(token),
    body: JSON.stringify({ participantId: (i % 2) + 1, sessionName: `PERF_ATTENDANCE_${stamp}_${i}`, status: 'Present', createdBy: EMAIL })
  })));

  const syncResults = [];
  for (const queueSize of [1, 10, 50]) {
    const records = Array.from({ length: queueSize }, (_, i) => ({
      localId: stamp + queueSize * 10000 + i,
      type: 'attendance', participantId: (i % 2) + 1,
      sessionName: `PERF_SYNC_${queueSize}_${stamp}_${i}`,
      status: i % 3 === 0 ? 'Late' : 'Present', createdBy: EMAIL
    }));
    const result = await timed('/api/sync', { method: 'POST', headers: headers(token), body: JSON.stringify({ records }) });
    syncResults.push({
      queueSize, status: result.status, durationMs: result.durationMs,
      synced: Array.isArray(result.body?.synced) ? result.body.synced.length : null,
      conflicts: Array.isArray(result.body?.conflicts) ? result.body.conflicts.length : null
    });
  }

  const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, note: 'Localhost timings only. Offline/cached browser timings require the manual checklist.', measurements, syncResults };
  const jsonPath = path.join(outputDir, 'performance-results.json');
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));

  const rows = [
    ['Operation','Run 1','Run 2','Run 3','Run 4','Run 5','Median ms','Average ms','Min ms','Max ms'],
    ...measurements.map(m => [m.name, ...m.runs, m.medianMs, m.averageMs, m.minMs, m.maxMs]),
    [],
    ['Queue size','HTTP status','Duration ms','Synced','Conflicts'],
    ...syncResults.map(x => [x.queueSize, x.status, x.durationMs, x.synced, x.conflicts])
  ];
  const csv = rows.map(row => row.map(v => `"${String(v ?? '').replaceAll('"','""')}"`).join(',')).join('\n');
  const csvPath = path.join(outputDir, 'performance-results.csv');
  fs.writeFileSync(csvPath, csv);
  console.log(JSON.stringify({ jsonPath, csvPath, measurements, syncResults }, null, 2));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
