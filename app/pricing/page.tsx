import type { Metadata } from 'next';
import { getRequestLocale } from '@/lib/i18n/server';
import { getServerT } from '@/lib/i18n/server-t';
import { fetchActivePlans, type PlansByRole } from '@/lib/pricing/plans';
import PricingClient from './PricingClient';

// Loading plans on the server means the page arrives complete, without a loading
// message that shifts the layout. Both settings are needed for current prices:
// force-dynamic alone still lets Next.js reuse a cached database reply.
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export function generateMetadata(): Metadata {
  const t = getServerT(getRequestLocale());
  return { title: t('pricing.metaTitle'), description: t('pricing.metaDescription') };
}

export default async function PricingPage() {
  let plans: PlansByRole = {};
  try {
    plans = await fetchActivePlans();
  } catch (error) {
    // Each section shows its own "no plans" message.
    console.error('Pricing page could not load plans', error);
  }

  return <PricingClient plans={plans} />;
}
