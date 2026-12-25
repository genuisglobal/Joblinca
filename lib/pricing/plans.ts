import { createServiceSupabaseClient } from '@/lib/supabase/service';

export interface PricingPlan {
  id: string;
  slug: string;
  name: string;
  description: string;
  role: string;
  plan_type: string;
  amount_xaf: number;
  duration_days: number | null;
  features: string[];
  sort_order: number;
}

export type PlansByRole = Record<string, PricingPlan[]>;

/** All active pricing plans, grouped by role and in display order. Throws if the query fails. */
export async function fetchActivePlans(role?: string): Promise<PlansByRole> {
  let query = createServiceSupabaseClient()
    .from('pricing_plans')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (role) {
    query = query.eq('role', role);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch plans: ${error.message}`);
  }

  const grouped: PlansByRole = {};
  for (const plan of (data || []) as PricingPlan[]) {
    (grouped[plan.role] ||= []).push(plan);
  }
  return grouped;
}
