import { redirect } from 'next/navigation';
import { addLocalePrefix } from '@/lib/i18n/locale';
import { getRequestLocale } from '@/lib/i18n/server';

/** There is no company directory yet, so old links go to the job list. */
export default function CompaniesPage() {
  redirect(addLocalePrefix('/jobs', getRequestLocale()));
}
