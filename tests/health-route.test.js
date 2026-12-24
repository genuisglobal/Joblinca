const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// A GET route that reads nothing from the request is prerendered at build time,
// which would freeze the health check at whatever it said during the deploy.
const source = fs.readFileSync(path.join(process.cwd(), 'app/api/health/route.ts'), 'utf8');
assert.match(source, /export const dynamic = 'force-dynamic';/);
// force-dynamic alone still reuses a cached database reply, hiding an outage.
assert.match(source, /export const fetchCache = 'force-no-store';/);

console.log('health-route tests passed');
