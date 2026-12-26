/** Only the applicant, the job's recruiter and admins can open an application's CV. */
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts');

const links = loadTs('lib/storage/resume-links.ts', {});

async function open({ userId, isAdmin = false }) {
  const signed = [];
  const row = {
    id: 'app-1',
    applicant_id: 'applicant',
    resume_url: 'https://x.supabase.co/storage/v1/object/public/application-cvs/applicant/cv.pdf',
    candidate_snapshot: null,
    jobs: { recruiter_id: 'recruiter' },
  };
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: row, error: null }) };
  const { GET } = loadTs('app/api/applications/[id]/resume/route.ts', {
    'next/server': {
      NextResponse: {
        json: (body, init) => ({ status: init.status, body }),
        redirect: (url) => ({ status: 307, url, headers: new Map() }),
      },
    },
    '@/lib/admin': { checkAdminStatus: async () => ({ isAdmin }) },
    '@/lib/supabase/server': {
      createServerSupabaseClient: () => ({ auth: { getUser: async () => ({ data: { user: userId ? { id: userId } : null } }) } }),
    },
    '@/lib/supabase/service': {
      createServiceSupabaseClient: () => ({
        from: () => chain,
        storage: {
          from: (bucket) => ({
            createSignedUrl: async (path) => (signed.push(`${bucket}/${path}`), { data: { signedUrl: 'https://signed.example/cv' }, error: null }),
          }),
        },
      }),
    },
    '@/lib/storage/sign-cv': { signCvUrl: async () => null },
    '@/lib/storage/resume-links': links,
  });
  const response = await GET({}, { params: { id: 'app-1' } });
  return { status: response.status, signed };
}

async function main() {
  for (const who of [{ userId: 'applicant' }, { userId: 'recruiter' }, { userId: 'staff', isAdmin: true }]) {
    assert.deepEqual(await open(who), { status: 307, signed: ['application-cvs/applicant/cv.pdf'] }, who.userId);
  }
  assert.deepEqual(await open({ userId: 'someone-else' }), { status: 403, signed: [] });
  assert.deepEqual(await open({ userId: null }), { status: 401, signed: [] });
  console.log("ok - application CVs open only for the applicant, the job's recruiter and admins");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
