import type { Metadata } from 'next';
import { CONTACT_EMAIL } from '@/lib/contact';
import { getRequestLocale } from '@/lib/i18n/server';
import { TERMS } from './terms-content';

export function generateMetadata(): Metadata {
  const { title, description } = TERMS[getRequestLocale()];
  return { title, description };
}

export default function TermsPage() {
  const terms = TERMS[getRequestLocale()];

  return (
    <main className="min-h-screen bg-gray-900 text-gray-100">
      <article className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{terms.title}</h1>
        <p className="mt-3 text-sm text-gray-400">{terms.updated}</p>

        <div className="mt-10 space-y-8 text-sm leading-7 text-gray-200 sm:text-base">
          {terms.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-xl font-semibold text-white">{section.heading}</h2>
              <ul className="mt-2 list-disc space-y-1 pl-6">
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <p className="mt-10 text-gray-300">
          {terms.contact}{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-400 hover:text-blue-300">
            {CONTACT_EMAIL}
          </a>
        </p>
      </article>
    </main>
  );
}
