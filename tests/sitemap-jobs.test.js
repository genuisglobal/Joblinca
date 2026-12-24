const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(relativePath, stubs = {}) {
  const source = fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', transpiled)(
    (id) => (id in stubs ? stubs[id] : require(id)),
    module,
    module.exports
  );
  return module.exports;
}

const lifecycle = load('lib/jobs/lifecycle.ts');
const { fetchSitemapJobs } = load('lib/seo/sitemap-jobs.ts', { '@/lib/jobs/lifecycle': lifecycle });

function fakeSupabase(rows, failFrom = Infinity) {
  const ranges = [];
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    range: async (from, to) => {
      ranges.push([from, to]);
      return from >= failFrom
        ? { data: null, error: { message: 'boom' } }
        : { data: rows.slice(from, to + 1), error: null };
    },
  };
  return { from: () => query, ranges };
}

const job = (i, extra = {}) => ({
  id: `job-${i}`,
  created_at: '2026-12-24T00:00:00Z',
  published: true,
  approval_status: 'approved',
  lifecycle_status: 'live',
  closes_at: null,
  removed_at: null,
  ...extra,
});

(async () => {
  // More than one page: nothing is cut off at 500 or 1,000.
  const many = fakeSupabase(Array.from({ length: 2300 }, (_, i) => job(i)));
  const all = await fetchSitemapJobs(many);
  assert.equal(new Set(all.map((j) => j.id)).size, 2300);
  assert.deepEqual(many.ranges, [[0, 999], [1000, 1999], [2000, 2999]]);

  // Closed, removed and archived jobs stay out.
  const mixed = await fetchSitemapJobs(
    fakeSupabase([
      job(1),
      job(2, { closes_at: '2020-01-01T00:00:00Z' }),
      job(3, { removed_at: '2026-12-01T00:00:00Z' }),
      job(4, { lifecycle_status: 'archived' }),
    ])
  );
  assert.deepEqual(mixed.map((j) => j.id), ['job-1']);

  // An error on any page is raised, never returned as a short list.
  const rows = Array.from({ length: 1500 }, (_, i) => job(i));
  await assert.rejects(fetchSitemapJobs(fakeSupabase(rows, 0)), /boom/);
  await assert.rejects(fetchSitemapJobs(fakeSupabase(rows, 1000)), /boom/);

  // Guards the original bug: a sitemap frozen at deploy time.
  const route = fs.readFileSync(path.join(process.cwd(), 'app/sitemap.ts'), 'utf8');
  assert.match(route, /export const revalidate = \d+;/);

  console.log('sitemap-jobs tests passed');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
