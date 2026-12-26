import { createServiceSupabaseClient } from '@/lib/supabase/service';

export interface PublicName {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
}

/**
 * Names and photos of people who appear publicly, such as company reviewers.
 * People cannot read each other's profiles, so this uses the server's access.
 * Never add private columns such as phone or email here.
 */
export async function fetchPublicNames(ids: Array<string | null>): Promise<Map<string, PublicName>> {
  const uniqueIds = Array.from(new Set(ids.filter((id): id is string => Boolean(id))));
  if (uniqueIds.length === 0) return new Map();

  const { data, error } = await createServiceSupabaseClient()
    .from('profiles')
    .select('id, full_name, avatar_url')
    .in('id', uniqueIds);

  if (error) {
    // A missing name should not take the whole page down.
    console.error('Could not load public names:', error.message);
  }
  return new Map(((data || []) as PublicName[]).map((row) => [row.id, row]));
}
