import type { MetadataRoute } from 'next';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import { fetchSitemapJobs, type SitemapJob } from '@/lib/seo/sitemap-jobs';
import { CATEGORY_SLUGS } from '@/lib/seo/job-categories';

// Without this the sitemap is built once per deploy and never picks up new jobs.
export const revalidate = 3600;

const CITIES = [
  'douala',
  'yaounde',
  'bafoussam',
  'limbe',
  'buea',
  'kribi',
  'bamenda',
  'garoua',
  'maroua',
  'bertoua',
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://joblinca.com';
  const supabase = createServiceSupabaseClient();

  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: new Date(), changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/jobs`, lastModified: new Date(), changeFrequency: 'hourly', priority: 0.9 },
    { url: `${baseUrl}/remote-jobs`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.8 },
    { url: `${baseUrl}/pricing`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.6 },
    { url: `${baseUrl}/cv-builder`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/learn-more/jobseekers`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/learn-more/recruiters`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/salary-insights`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/terms`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.3 },
  ];

  // City pages
  const cityPages: MetadataRoute.Sitemap = CITIES.map((city) => ({
    url: `${baseUrl}/jobs-in/${city}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: 0.8,
  }));

  // Programmatic city × category landing pages (long-tail SEO)
  const categoryCityPages: MetadataRoute.Sitemap = CITIES.flatMap((city) =>
    CATEGORY_SLUGS.map((category) => ({
      url: `${baseUrl}/jobs-in/${city}/${category}`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.75,
    }))
  );

  // Active job pages. When an hourly refresh fails, rethrowing makes Next.js keep
  // serving the last good sitemap. A build has no earlier copy to fall back on,
  // so it carries on without jobs and the next refresh fills them in.
  let jobs: SitemapJob[] = [];
  try {
    jobs = await fetchSitemapJobs(supabase);
  } catch (error) {
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw error;
    console.error('[sitemap] building without job pages:', error);
  }

  const jobPages: MetadataRoute.Sitemap = jobs.map((job) => ({
    url: `${baseUrl}/jobs/${job.id}`,
    lastModified: new Date(job.created_at),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  // Company pages (verified recruiters)
  const { data: recruiters } = await supabase
    .from('recruiters')
    .select('id, created_at')
    .eq('verified', true)
    .limit(200);

  const companyPages: MetadataRoute.Sitemap = (recruiters || []).map((r) => ({
    url: `${baseUrl}/company/${r.id}`,
    lastModified: new Date(r.created_at),
    changeFrequency: 'weekly' as const,
    priority: 0.5,
  }));

  return [...staticPages, ...cityPages, ...categoryCityPages, ...jobPages, ...companyPages];
}
