/**
 * Guards the French the site shows: common words must keep their accents, and
 * every plan seeded in English must have a French version.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const read = (file) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
function load(file) {
  const out = ts.transpileModule(read(file), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', out)(require, module, module.exports);
  return module.exports;
}

const fr = load('lib/i18n/translations/fr.ts').default;
const UNACCENTED =
  /(?<![\p{L}])(opportunites?|securite|francais|competences?|experience|telephone|numero|creer|creez|deja|etes|etapes?|reponses?|selectionnez|reessayer|reessayez|candidature envoyee|preparation|decouvrez|region|reseau|verification|creneaux?|parametres|donnees|academiques?|echec|resultats?|priorite|jusqu'a)(?![\p{L}])/iu;
const wrong = Object.entries(fr).filter(([, text]) => UNACCENTED.test(text.replace(/\{\w+\}/g, '')));
assert.deepEqual(wrong, [], 'French text is missing accents');

const { localizePlan, planText } = load('lib/pricing/plan-text.ts');
const plan = { name: 'Monthly Premium', description: 'Full access for 1 month', features: ['AI interview simulation', 'Something new'] };
assert.deepEqual(localizePlan(plan, 'en'), plan);
assert.deepEqual(localizePlan(plan, 'fr'), {
  name: 'Premium mensuel',
  description: 'Accès complet pendant 1 mois',
  features: ["Simulation d'entretien par IA", 'Something new'],
});

// Plans on sale on the pricing page, as seeded by the payments migration.
const seed = read('supabase/migrations/20260202000100_payments_and_subscriptions.sql');
const rows = [...seed.matchAll(/\('((?:js|talent)_\w+|job_tier1_diy|job_tier1_featured|job_tier2_shortlist)', '([^']+)', '([^']+)'/g)];
assert.ok(rows.length >= 9, `expected the seeded plans, found ${rows.length}`);
for (const [, slug, name, description] of rows) {
  assert.notEqual(planText(name, 'fr'), name, `${slug}: no French name`);
  assert.notEqual(planText(description, 'fr'), description, `${slug}: no French description`);
}

console.log('french-text tests passed');
