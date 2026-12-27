'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import PaymentModal from '@/app/components/PaymentModal';
import { useTranslation } from '@/lib/i18n';
import { addLocalePrefix } from '@/lib/i18n/locale';
import { localizePlan } from '@/lib/pricing/plan-text';
import { SHORTLIST_PLAN_SLUGS } from '@/lib/vetting/billing';
import type { PlansByRole, PricingPlan as Plan } from '@/lib/pricing/plans';

type DurationFilter = 'monthly' | 'quarterly' | 'biannual';
type RoleFilter = 'job_seeker' | 'talent' | 'recruiter' | null;

/**
 * Recruiter plans that can be bought here, with what the site really gives for
 * each. The feature text stored in the database lists things that do not exist
 * (posting limits, a recruiter badge), so it is not shown.
 */
const RECRUITER_PLAN_COPY: Record<string, { key: string; features: number }> = {
  recruiter_basic: { key: 'basic', features: 3 },
  recruiter_trusted: { key: 'trusted', features: 2 },
  recruiter_premium: { key: 'premium', features: 3 },
};
// Shortlists are bought for one job, from the recruiter's Shortlists page. The
// other per-job plans have no buying screen, so they are not shown.

function normalizeRoleFilter(raw: string | null): RoleFilter {
  const normalized = (raw || '').trim().toLowerCase();
  if (normalized === 'job_seeker' || normalized === 'talent' || normalized === 'recruiter') {
    return normalized;
  }
  return null;
}

export default function PricingClient({ plans }: { plans: PlansByRole }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t } = useTranslation();
  const [duration, setDuration] = useState<DurationFilter>('monthly');
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [showPayment, setShowPayment] = useState(false);
  const roleFilter = useMemo(
    () => normalizeRoleFilter(searchParams.get('role')),
    [searchParams]
  );

  const durationMap: Record<DurationFilter, number> = {
    monthly: 30,
    quarterly: 90,
    biannual: 180,
  };

  function filterByDuration(planList: Plan[]): Plan[] {
    return planList.filter(
      (p) => p.plan_type === 'subscription' && p.duration_days === durationMap[duration]
    );
  }

  function handleSubscribe(plan: Plan) {
    setSelectedPlan(plan);
    setShowPayment(true);
  }

  const jobSeekerPlans = filterByDuration(plans.job_seeker || []);
  const talentPlans = filterByDuration(plans.talent || []);
  const recruiterPlans = (plans.recruiter || [])
    .filter((plan) => plan.slug in RECRUITER_PLAN_COPY)
    .map((plan) => {
      const copy = RECRUITER_PLAN_COPY[plan.slug];
      return {
        ...plan,
        description: t(`pricing.recruiter.${copy.key}.description`),
        features: Array.from({ length: copy.features }, (_, i) =>
          t(`pricing.recruiter.${copy.key}.feature${i + 1}`)
        ),
      };
    });
  const shortlistPlans = (plans.recruiter || []).filter((plan) =>
    SHORTLIST_PLAN_SLUGS.includes(plan.slug)
  );

  const showJobSeeker = roleFilter === null || roleFilter === 'job_seeker';
  const showTalent = roleFilter === null || roleFilter === 'talent';
  const showRecruiter = roleFilter === null || roleFilter === 'recruiter';
  const showDurationToggle = showJobSeeker || showTalent;

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* The site header (NavBar) already links home and, when signed in, to the dashboard. */}
      <div className="max-w-7xl mx-auto px-4 py-8 sm:py-12">
        {/* Title */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold mb-4">{t('pricing.title')}</h1>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            {roleFilter
              ? t('pricing.subtitleRole')
              : t('pricing.subtitleDefault')}
          </p>
        </div>

        {/* Duration Toggle */}
        {showDurationToggle && (
          <div className="flex justify-center mb-12">
            <div className="bg-gray-800 rounded-lg p-1 flex gap-1">
              {(['monthly', 'quarterly', 'biannual'] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setDuration(d)}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    duration === d
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {d === 'monthly'
                    ? t('pricing.duration.oneMonth')
                    : d === 'quarterly'
                      ? t('pricing.duration.threeMonths')
                      : t('pricing.duration.sixMonths')}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Job Seekers Section */}
        {showJobSeeker && (
          <section className="mb-16">
            <h2 className="text-2xl font-bold mb-2">{t('pricing.forJobSeekers')}</h2>
            <p className="text-gray-400 mb-6">
              {t('pricing.jobSeekerDescription')}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {jobSeekerPlans.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  onSubscribe={() => handleSubscribe(plan)}
                />
              ))}
              {jobSeekerPlans.length === 0 && (
                <p className="text-gray-500 col-span-3">{t('pricing.noPlansDuration')}</p>
              )}
            </div>
          </section>
        )}

        {/* Talents Section */}
        {showTalent && (
          <section className="mb-16">
            <h2 className="text-2xl font-bold mb-2">{t('pricing.forTalents')}</h2>
            <p className="text-gray-400 mb-6">
              {t('pricing.talentDescription')}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {talentPlans.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  onSubscribe={() => handleSubscribe(plan)}
                />
              ))}
              {talentPlans.length === 0 && (
                <p className="text-gray-500 col-span-3">{t('pricing.noPlansDuration')}</p>
              )}
            </div>
          </section>
        )}

        {showRecruiter && (
          <section className="mb-16">
            <h2 className="text-2xl font-bold mb-2">{t('pricing.forRecruiters')}</h2>
            <p className="text-gray-400 mb-6">
              {t('pricing.recruiterDescription')}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {recruiterPlans.map((plan) => (
                <PlanCard key={plan.id} plan={plan} onSubscribe={() => handleSubscribe(plan)} />
              ))}
              {recruiterPlans.length === 0 && (
                <p className="text-gray-500 col-span-3">{t('pricing.noRecruiterPlans')}</p>
              )}
            </div>
            {shortlistPlans.length > 0 && (
              <>
                <h3 className="text-xl font-bold mt-10 mb-2">{t('pricing.shortlistTitle')}</h3>
                <p className="text-gray-400 mb-6">{t('pricing.shortlistDescription')}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {shortlistPlans.map((plan) => (
                    <PlanCard
                      key={plan.id}
                      plan={plan}
                      onSubscribe={() =>
                        router.push(addLocalePrefix('/dashboard/recruiter/shortlists', locale))
                      }
                      ctaLabel={t('pricing.orderShortlist')}
                    />
                  ))}
                </div>
              </>
            )}
          </section>
        )}
      </div>

      {/* Payment Modal */}
      {showPayment && selectedPlan && (
        <PaymentModal
          plan={localizePlan(selectedPlan, locale)}
          onClose={() => {
            setShowPayment(false);
            setSelectedPlan(null);
          }}
        />
      )}
    </div>
  );
}

function PlanCard({
  plan: rawPlan,
  onSubscribe,
  highlight,
  ctaLabel,
}: {
  plan: Plan;
  onSubscribe: () => void;
  highlight?: boolean;
  ctaLabel?: string;
}) {
  const { locale, t } = useTranslation();
  const plan = localizePlan(rawPlan, locale);
  const features = Array.isArray(plan.features) ? plan.features : [];

  return (
    <div
      className={`rounded-lg border p-6 flex flex-col ${
        highlight
          ? 'border-blue-500 bg-blue-900/20 ring-1 ring-blue-500/30'
          : 'border-gray-700 bg-gray-800'
      }`}
    >
      {highlight && (
        <span className="text-xs font-semibold text-blue-400 uppercase mb-2">
          {t('pricing.mostPopular')}
        </span>
      )}
      <h3 className="text-lg font-semibold mb-1">{plan.name}</h3>
      <p className="text-gray-400 text-sm mb-4">{plan.description}</p>
      <div className="mb-4">
        <span className="text-3xl font-bold">
          {plan.amount_xaf.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')}
        </span>
        <span className="text-gray-400 text-sm ml-1">CFA</span>
        <span className="text-gray-500 text-sm ml-1">
          {plan.duration_days
            ? t('pricing.daysSuffix', { count: plan.duration_days })
            : plan.plan_type === 'per_job'
              ? t('pricing.perJob')
              : t('pricing.oneTime')}
        </span>
      </div>
      <ul className="space-y-2 mb-6 flex-1">
        {features.map((feature, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
            <svg
              className="w-4 h-4 text-green-400 mt-0.5 shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
            {feature}
          </li>
        ))}
      </ul>
      <button
        onClick={onSubscribe}
        className={`w-full py-2.5 rounded-lg font-medium transition-colors ${
          highlight
            ? 'bg-blue-600 hover:bg-blue-700 text-white'
            : 'bg-gray-700 hover:bg-gray-600 text-white'
        }`}
      >
        {ctaLabel || t('pricing.subscribe')}
      </button>
    </div>
  );
}
