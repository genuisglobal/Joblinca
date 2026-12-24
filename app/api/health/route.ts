import { NextResponse } from 'next/server';
import { createServiceSupabaseClient } from '@/lib/supabase/service';

// Both are needed: the first stops the route being prerendered at build time, the
// second stops Next.js reusing a cached database reply while the database is down.
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function GET() {
  try {
    const supabase = createServiceSupabaseClient();

    // Lightweight connectivity check — fetches zero rows but proves the
    // database is reachable and responding.
    const { error } = await supabase.from('jobs').select('id').limit(1);

    if (error) {
      throw error;
    }

    return NextResponse.json(
      { status: 'ok', timestamp: new Date().toISOString() },
      { status: 200 },
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Unknown database error';
    return NextResponse.json(
      { status: 'error', message },
      { status: 503 },
    );
  }
}
