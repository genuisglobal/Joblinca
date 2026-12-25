import { NextResponse } from 'next/server';
import { fetchActivePlans } from '@/lib/pricing/plans';

const ALLOWED_ROLES = new Set(['job_seeker', 'talent', 'recruiter']);

/**
 * GET /api/pricing-plans
 *
 * Public endpoint that returns all active pricing plans grouped by role.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const roleParam = (url.searchParams.get('role') || '').trim().toLowerCase();

    if (roleParam && !ALLOWED_ROLES.has(roleParam)) {
      return NextResponse.json({ error: 'Invalid role filter' }, { status: 400 });
    }

    return NextResponse.json({ plans: await fetchActivePlans(roleParam) });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch plans' }, { status: 500 });
  }
}
