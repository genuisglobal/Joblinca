import type { SupabaseClient } from '@supabase/supabase-js';
import { isJobPubliclyListable, type JobLifecycleFields } from '@/lib/jobs/lifecycle';

export type SitemapJob = JobLifecycleFields & { id: string; created_at: string };

// Supabase returns at most 1,000 rows per request by default.
export const SITEMAP_PAGE_SIZE = 1000;
// A sitemap file may hold 50,000 URLs; leave room for the other pages.
export const SITEMAP_MAX_JOBS = 45000;

/**
 * Every publicly listable job, newest first. Throws on a database error so the
 * caller never mistakes an outage for "there are no jobs".
 */
export async function fetchSitemapJobs(
  supabase: Pick<SupabaseClient, 'from'>
): Promise<SitemapJob[]> {
  const jobs: SitemapJob[] = [];

  for (let from = 0; from < SITEMAP_MAX_JOBS; from += SITEMAP_PAGE_SIZE) {
    const { data, error } = await supabase
      .from('jobs')
      .select('id, created_at, closes_at, lifecycle_status, published, approval_status, removed_at')
      .eq('published', true)
      .eq('approval_status', 'approved')
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + SITEMAP_PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Sitemap job query failed: ${error.message}`);
    }

    const page = (data || []) as SitemapJob[];
    jobs.push(...page);
    if (page.length < SITEMAP_PAGE_SIZE) break;
  }

  return jobs.filter((job) => isJobPubliclyListable(job));
}
