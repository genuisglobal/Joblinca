import type { Locale } from '@/lib/i18n/locale';

/**
 * French for the plan text stored (in English) in the pricing_plans table.
 * Keyed by the English text, so if a plan is reworded in the database the new
 * English wording is shown until its French is added here.
 */
const FRENCH_PLAN_TEXT: Record<string, string> = {
  // Names
  'Monthly Premium': 'Premium mensuel',
  'Quarterly Premium': 'Premium trimestriel',
  'Biannual Premium': 'Premium semestriel',
  'Monthly Talent': 'Talent mensuel',
  'Quarterly Talent': 'Talent trimestriel',
  'Biannual Talent': 'Talent semestriel',
  'Basic Recruiter': 'Recruteur Basique',
  'Trusted Recruiter': 'Recruteur de confiance',
  'Premium Recruiter': 'Recruteur Premium',
  'DIY Posting': 'Publication autonome',
  'Featured Add-on': 'Mise en avant',
  'Shortlist Service': 'Service de présélection',
  'Pay only if you hire': 'Payez seulement si vous recrutez',
  // Descriptions
  'Full access for 1 month': 'Accès complet pendant 1 mois',
  'Full access for 3 months': 'Accès complet pendant 3 mois',
  'Full access for 6 months': 'Accès complet pendant 6 mois',
  'Talent access for 1 month': 'Accès Talent pendant 1 mois',
  'Talent access for 3 months': 'Accès Talent pendant 3 mois',
  'Talent access for 6 months': 'Accès Talent pendant 6 mois',
  'Post jobs, view applicants': 'Publiez des offres et consultez les candidats',
  'Priority review, higher limits (yearly)': 'Examen prioritaire et limites plus élevées (par an)',
  'Featured badge, managed hiring access (yearly)':
    'Badge mis en avant et accès au recrutement accompagné (par an)',
  'Post and manage your job listing': "Publiez et gérez votre offre d'emploi",
  'Feature your job listing': "Mettez votre offre d'emploi en avant",
  'We screen and shortlist candidates': 'Nous évaluons et présélectionnons les candidats',
  'Deposit now; the balance is due only if you hire someone from your shortlist':
    "Un acompte maintenant ; le solde n'est dû que si vous recrutez une personne de la présélection",
  // Features
  'Ranked shortlist of screened candidates within 72 hours':
    'Présélection classée de candidats évalués sous 72 heures',
  '15,000 CFA deposit now': 'Acompte de 15 000 CFA maintenant',
  '70,000 CFA balance for each person you hire from the shortlist within 6 months':
    'Solde de 70 000 CFA pour chaque personne de la présélection recrutée dans les 6 mois',
  'Unlimited AI resume optimization': 'Optimisation de CV par IA illimitée',
  'Premium resume templates & PDF download': 'Modèles de CV premium et téléchargement PDF',
  'AI interview simulation': "Simulation d'entretien par IA",
  'Priority application visibility': 'Visibilité prioritaire de vos candidatures',
  'Advanced course access (Skill Up)': 'Accès aux cours avancés (Skill Up)',
  'AI career counselling': "Conseils d'orientation par IA",
  'Portfolio boost / featured profile': 'Portfolio valorisé / profil mis en avant',
  'Certificate verification fast-track': 'Vérification accélérée des certificats',
  'Post jobs': "Publication d'offres",
  'View applicants': 'Consultation des candidats',
  'Basic search': 'Recherche simple',
  'Priority review': 'Examen prioritaire',
  'Higher job posting limits': "Limites de publication d'offres plus élevées",
  'Advanced search': 'Recherche avancée',
  'Analytics dashboard': 'Tableau de bord analytique',
  'Featured recruiter badge': 'Badge recruteur mis en avant',
  'Managed hiring access': 'Accès au recrutement accompagné',
  'Dedicated support': 'Assistance dédiée',
  'Unlimited postings': 'Publications illimitées',
  'Advanced analytics': 'Statistiques avancées',
  'Job listing for 30 days': 'Offre publiée pendant 30 jours',
  'Applicant management': 'Gestion des candidatures',
  'Basic analytics': 'Statistiques de base',
  'Featured placement': 'Emplacement mis en avant',
  'Highlighted listing': 'Offre mise en évidence',
  'Candidate screening': 'Évaluation des candidats',
  'Shortlist delivery': 'Remise de la présélection',
  'Interview scheduling support': 'Aide à la planification des entretiens',
};

export function planText(text: string, locale: Locale): string {
  return locale === 'fr' ? FRENCH_PLAN_TEXT[text] ?? text : text;
}

export function localizePlan<T extends { name: string; description?: string; features?: string[] }>(
  plan: T,
  locale: Locale
): T {
  return {
    ...plan,
    name: planText(plan.name, locale),
    ...(plan.description && { description: planText(plan.description, locale) }),
    ...(Array.isArray(plan.features) && {
      features: plan.features.map((feature) => planText(feature, locale)),
    }),
  };
}
