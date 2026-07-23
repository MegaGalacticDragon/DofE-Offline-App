'use strict';

const fs = require('fs');
const path = require('path');
const outputDir = path.join(__dirname, 'output');
fs.mkdirSync(outputDir, { recursive: true });

async function main() {
  const db = require('../config/db');
  const [users] = await db.execute('SELECT id, email, role, password_hash FROM users ORDER BY id');
  const checks = users.map(user => ({
    id: user.id,
    email: user.email,
    role: user.role,
    hashPresent: typeof user.password_hash === 'string' && user.password_hash.length > 20,
    looksLikeBcrypt: typeof user.password_hash === 'string' && user.password_hash.startsWith('$2'),
    plaintextPasswordDetected: user.password_hash === 'password'
  }));

  const counts = {};
  for (const table of ['users','participants','attendance','incidents','readiness','conflicts','audit_logs']) {
    const [rows] = await db.query(`SELECT COUNT(*) AS count FROM \`${table}\``);
    counts[table] = Number(rows[0].count);
  }

  const report = {
    generatedAt: new Date().toISOString(),
    usersChecked: checks.length,
    allHashesPresent: checks.every(x => x.hashPresent),
    allLookLikeBcrypt: checks.every(x => x.looksLikeBcrypt),
    noPlaintextPasswords: checks.every(x => !x.plaintextPasswordDetected),
    checks,
    tableCounts: counts
  };
  const out = path.join(outputDir, 'db-security-results.json');
  fs.writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ outputPath: out, ...report }, null, 2));
  await db.end();
}

main().catch(error => { console.error(error); process.exitCode = 1; });
