interface Terms {
  title: string;
  description: string;
  updated: string;
  sections: { heading: string; points: string[] }[];
  contact: string;
}

export const TERMS: Record<'en' | 'fr', Terms> = {
  en: {
    title: 'Terms of Use',
    description: 'The rules for using Joblinca as a job seeker or an employer.',
    updated: 'Last updated: December 26, 2026',
    sections: [
      {
        heading: '1. About these terms',
        points: [
          'These terms apply when you use the Joblinca website or our WhatsApp service. By using them, you accept these terms.',
          'Joblinca helps people find work and helps employers find candidates. We are not the employer for the jobs listed, unless a listing says so.',
        ],
      },
      {
        heading: '2. Your account',
        points: [
          'You must be legally allowed to work, or to act for the company you represent.',
          'Give accurate information and keep it up to date.',
          'Keep your password private. Tell us if you think someone else is using your account.',
        ],
      },
      {
        heading: '3. Job listings',
        points: [
          'Some listings are posted by employers on Joblinca. Others are collected from public sources, and we link to the original where we have it.',
          'We check listings, but we cannot guarantee that every listing is accurate or still open, or that you will be hired.',
          'Never pay anyone to get a job or an interview. If a listing asks for money, do not pay, and report it to us.',
        ],
      },
      {
        heading: '4. Applying for jobs',
        points: [
          'When you apply through Joblinca, we share your application, including your CV, with the employer.',
          'Some listings send you to another website or contact. Their own rules apply there.',
          'Employers decide who to interview and hire.',
        ],
      },
      {
        heading: '5. Employers',
        points: [
          'Post only real openings that you are allowed to fill, with a clear description.',
          'Do not ask candidates for money, and do not discriminate unlawfully.',
          'Use candidate information only for recruitment, and keep it safe.',
          'We may review, edit the format of, refuse or remove a listing.',
        ],
      },
      {
        heading: '6. Payments',
        points: [
          'Browsing and applying for jobs is free. Some extra services for job seekers and employers are paid.',
          'The price is shown before you pay. Payment is by MTN Mobile Money or Orange Money.',
          'If automatic renewal is on, we may request the next payment when your plan is about to end. You can turn it off on your subscription page.',
          'If you were charged by mistake or did not receive what you paid for, contact us with the transaction reference and we will look into it.',
        ],
      },
      {
        heading: '7. AI features',
        points: [
          'Some features use artificial intelligence, for example to suggest CV improvements, match jobs or answer on WhatsApp. It can make mistakes, so check important information yourself.',
        ],
      },
      {
        heading: '8. What is not allowed',
        points: [
          'Fraud, false listings, false identities or harassment.',
          'Copying the site or collecting personal data in bulk without our written permission.',
          'Trying to break into, overload or disrupt the service.',
        ],
      },
      {
        heading: '9. Your content',
        points: [
          'Your CV, profile and listings remain yours. You allow us to store, display and share them as needed to run the service.',
          'You must have the right to share what you upload.',
        ],
      },
      {
        heading: '10. Suspension and closing accounts',
        points: [
          'You can stop using Joblinca at any time and ask us to close your account.',
          'We may suspend or close an account that breaks these terms or puts others at risk.',
        ],
      },
      {
        heading: '11. Our responsibility',
        points: [
          'We work to keep the service available and accurate, but it may be interrupted or contain errors.',
          'As far as the law allows, we are not responsible for decisions or agreements made between candidates and employers, or for other websites we link to.',
          'Nothing in these terms removes rights that the law gives you.',
        ],
      },
      {
        heading: '12. Law and changes',
        points: [
          'These terms are governed by the laws of Cameroon.',
          'We may update these terms. The date at the top shows the latest version.',
        ],
      },
    ],
    contact: 'Questions about these terms?',
  },
  fr: {
    title: 'Conditions d’utilisation',
    description: 'Les règles d’utilisation de Joblinca pour les candidats et les employeurs.',
    updated: 'Dernière mise à jour : 26 décembre 2026',
    sections: [
      {
        heading: '1. À propos de ces conditions',
        points: [
          'Ces conditions s’appliquent lorsque vous utilisez le site Joblinca ou notre service WhatsApp. En les utilisant, vous acceptez ces conditions.',
          'Joblinca aide les personnes à trouver un emploi et les employeurs à trouver des candidats. Nous ne sommes pas l’employeur des postes publiés, sauf si l’offre l’indique.',
        ],
      },
      {
        heading: '2. Votre compte',
        points: [
          'Vous devez être légalement autorisé à travailler, ou à agir pour l’entreprise que vous représentez.',
          'Donnez des informations exactes et tenez-les à jour.',
          'Gardez votre mot de passe secret. Prévenez-nous si vous pensez que quelqu’un d’autre utilise votre compte.',
        ],
      },
      {
        heading: '3. Offres d’emploi',
        points: [
          'Certaines offres sont publiées par des employeurs sur Joblinca. D’autres proviennent de sources publiques, avec un lien vers l’original lorsque nous l’avons.',
          'Nous vérifions les offres, mais nous ne pouvons pas garantir que chaque offre est exacte ou encore ouverte, ni que vous serez recruté.',
          'Ne payez jamais pour obtenir un emploi ou un entretien. Si une offre demande de l’argent, ne payez pas et signalez-la-nous.',
        ],
      },
      {
        heading: '4. Candidatures',
        points: [
          'Lorsque vous postulez avec Joblinca, nous transmettons votre candidature, y compris votre CV, à l’employeur.',
          'Certaines offres vous renvoient vers un autre site ou contact. Leurs propres règles s’y appliquent.',
          'Les employeurs décident qui convoquer en entretien et qui recruter.',
        ],
      },
      {
        heading: '5. Employeurs',
        points: [
          'Publiez uniquement de vrais postes que vous êtes autorisé à pourvoir, avec une description claire.',
          'Ne demandez pas d’argent aux candidats et ne pratiquez aucune discrimination illégale.',
          'Utilisez les informations des candidats uniquement pour le recrutement et protégez-les.',
          'Nous pouvons examiner, remettre en forme, refuser ou retirer une offre.',
        ],
      },
      {
        heading: '6. Paiements',
        points: [
          'Consulter les offres et postuler est gratuit. Certains services supplémentaires pour les candidats et les employeurs sont payants.',
          'Le prix est affiché avant le paiement. Le paiement se fait par MTN Mobile Money ou Orange Money.',
          'Si le renouvellement automatique est activé, nous pouvons demander le paiement suivant lorsque votre forfait arrive à sa fin. Vous pouvez le désactiver sur la page de votre abonnement.',
          'Si vous avez été débité par erreur ou n’avez pas reçu ce que vous avez payé, contactez-nous avec la référence de la transaction et nous examinerons votre demande.',
        ],
      },
      {
        heading: '7. Fonctions d’IA',
        points: [
          'Certaines fonctions utilisent l’intelligence artificielle, par exemple pour améliorer un CV, proposer des offres ou répondre sur WhatsApp. Elle peut se tromper : vérifiez vous-même les informations importantes.',
        ],
      },
      {
        heading: '8. Ce qui est interdit',
        points: [
          'La fraude, les fausses offres, les fausses identités ou le harcèlement.',
          'Copier le site ou collecter des données personnelles en masse sans notre autorisation écrite.',
          'Tenter de pirater, de surcharger ou de perturber le service.',
        ],
      },
      {
        heading: '9. Vos contenus',
        points: [
          'Votre CV, votre profil et vos offres restent à vous. Vous nous autorisez à les conserver, les afficher et les partager selon les besoins du service.',
          'Vous devez avoir le droit de partager ce que vous mettez en ligne.',
        ],
      },
      {
        heading: '10. Suspension et fermeture de compte',
        points: [
          'Vous pouvez cesser d’utiliser Joblinca à tout moment et nous demander de fermer votre compte.',
          'Nous pouvons suspendre ou fermer un compte qui ne respecte pas ces conditions ou met d’autres personnes en danger.',
        ],
      },
      {
        heading: '11. Notre responsabilité',
        points: [
          'Nous faisons le nécessaire pour que le service reste disponible et exact, mais il peut être interrompu ou contenir des erreurs.',
          'Dans les limites de la loi, nous ne sommes pas responsables des décisions ou accords entre candidats et employeurs, ni des autres sites vers lesquels nous renvoyons.',
          'Ces conditions ne vous retirent aucun droit prévu par la loi.',
        ],
      },
      {
        heading: '12. Droit applicable et modifications',
        points: [
          'Ces conditions sont régies par le droit camerounais.',
          'Nous pouvons modifier ces conditions. La date en haut de la page indique la dernière version.',
        ],
      },
    ],
    contact: 'Des questions sur ces conditions ?',
  },
};
