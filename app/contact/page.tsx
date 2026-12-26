import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT_EMAIL } from '@/lib/contact';
import { addLocalePrefix } from '@/lib/i18n/locale';
import { getRequestLocale } from '@/lib/i18n/server';

const COPY = {
  en: {
    title: 'Contact us',
    description: 'Get in touch with Joblinca about hiring, your account or a job listing.',
    intro: 'Email us and tell us what you need. We reply in English or French.',
    topics: [
      ['Hiring', 'Your company name, the role, the city and how many people you need.'],
      ['Your account or a payment', 'The email or phone number on your account. For a payment, add the date, the amount and the transaction reference.'],
      ['A problem with a job listing', 'The link to the listing and what is wrong with it.'],
    ],
    warning: 'Never send us your password or your Mobile Money PIN. We will never ask for them.',
    postJob: 'Post a job',
  },
  fr: {
    title: 'Nous contacter',
    description: 'Contactez Joblinca au sujet d’un recrutement, de votre compte ou d’une offre.',
    intro: 'Écrivez-nous en expliquant votre besoin. Nous répondons en français ou en anglais.',
    topics: [
      ['Recruter', 'Le nom de votre entreprise, le poste, la ville et le nombre de personnes recherchées.'],
      ['Votre compte ou un paiement', 'L’e-mail ou le numéro de téléphone de votre compte. Pour un paiement, ajoutez la date, le montant et la référence de la transaction.'],
      ['Un problème avec une offre', 'Le lien de l’offre et ce qui ne va pas.'],
    ],
    warning: 'Ne nous envoyez jamais votre mot de passe ni votre code PIN Mobile Money. Nous ne vous les demanderons jamais.',
    postJob: 'Publier une offre',
  },
};

export function generateMetadata(): Metadata {
  const { title, description } = COPY[getRequestLocale()];
  return { title, description };
}

export default function ContactPage() {
  const locale = getRequestLocale();
  const copy = COPY[locale];

  return (
    <main className="min-h-screen bg-gray-900 text-gray-100">
      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
        <p className="mt-4 text-gray-300">{copy.intro}</p>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white transition-colors hover:bg-blue-700"
        >
          {CONTACT_EMAIL}
        </a>

        <dl className="mt-10 space-y-6">
          {copy.topics.map(([heading, text]) => (
            <div key={heading}>
              <dt className="font-semibold text-white">{heading}</dt>
              <dd className="mt-1 text-gray-300">{text}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-10 text-sm text-gray-400">{copy.warning}</p>
        <Link
          href={addLocalePrefix('/recruiter/post-job', locale)}
          className="mt-6 inline-block text-blue-400 hover:text-blue-300"
        >
          {copy.postJob}
        </Link>
      </section>
    </main>
  );
}
