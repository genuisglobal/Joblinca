const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const read = (file) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

// force-dynamic alone still reuses a cached database reply, freezing the sponsor list.
const route = read('app/api/sponsors/homepage/route.ts');
assert.match(route, /export const dynamic = 'force-dynamic';/);
assert.match(route, /export const fetchCache = 'force-no-store';/);

let databaseDown = false;

function createServiceSupabaseClient() {
  return {
    from() {
      const query = {
        then: (resolve) =>
          resolve(
            databaseDown
              ? { data: null, error: { message: 'database unavailable' } }
              : { data: [], error: null }
          ),
      };
      for (const method of ['select', 'eq', 'in', 'order', 'limit']) {
        query[method] = () => query;
      }
      return query;
    },
  };
}

const compiled = ts.transpileModule(read('lib/sponsorships.ts'), {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
}).outputText;
const loaded = { exports: {} };
new Function('require', 'module', 'exports', compiled)(
  (id) => (id === '@/lib/supabase/service' ? { createServiceSupabaseClient } : require(id)),
  loaded,
  loaded.exports
);

async function run() {
  const load = () => loaded.exports.getActiveSponsorFeedItems({ placement: 'homepage_shelf' });

  databaseDown = true;
  await assert.rejects(load, /database unavailable/);

  // The feed must recover by itself once the database is back.
  databaseDown = false;
  assert.deepEqual(await load(), []);

  console.log('sponsor-feed tests passed');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
