"use client";

import { useState, ChangeEvent, useEffect, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { CustomQuestion } from '@/lib/questions';
import QuestionBuilder from './QuestionBuilder';
import AIQuestionGenerator from './AIQuestionGenerator';
import InternshipConfigurationFields, {
  applyInternshipTrackPreset,
  buildInternshipRequirementsPayload,
  createEmptyInternshipRequirementsFormState,
} from '@/components/jobs/InternshipConfigurationFields';
import { getInternshipTrackPostingPreset } from '@/lib/internship-posting';
import { type InternshipTrack } from '@/lib/opportunities';

import { ACTIVE_ADMIN_TYPES } from '@/lib/admin-types';
import { useTranslation } from '@/lib/i18n/context';

type ApplyMethod = 'joblinca' | 'external_url' | 'email' | 'phone' | 'whatsapp' | 'multiple';

type RecruiterOption = {
  id: string;
  label: string;
  companyName: string | null;
  companyLogoUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
};

type RecruiterProfileDefaults = {
  companyName: string | null;
  companyLogoUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
};

type RecruiterDefaultSnapshot = {
  companyName: string;
  companyLogoUrl: string;
  applyEmail: string;
  applyPhone: string;
  applyWhatsapp: string;
};

function formatRecruiterLabel(profile: {
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  email?: string | null;
}, companyName?: string | null, unknownLabel = 'Unknown recruiter'): string {
  const name =
    profile.first_name || profile.last_name
      ? `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim()
      : profile.full_name || profile.email || unknownLabel;

  return companyName ? `${name} (${companyName})` : name;
}

function buildRecruiterDefaultSnapshot(
  defaults: RecruiterProfileDefaults | null
): RecruiterDefaultSnapshot | null {
  if (!defaults) {
    return null;
  }

  const contactPhone = defaults.contactPhone?.trim() || '';

  return {
    companyName: defaults.companyName?.trim() || '',
    companyLogoUrl: defaults.companyLogoUrl?.trim() || '',
    applyEmail: defaults.contactEmail?.trim() || '',
    applyPhone: contactPhone,
    applyWhatsapp: contactPhone,
  };
}

function shouldSyncUneditedField(currentValue: string, previousValue: string) {
  return !currentValue.trim() || currentValue === previousValue;
}

export default function NewJobPage() {
  const router = useRouter();
  const supabase = createClient();
  const { t } = useTranslation();
  // Async role check runs once; read the latest translator through a ref
  const tRef = useRef(t);
  tRef.current = t;
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [salary, setSalary] = useState('');
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');
  const [salaryCurrency, setSalaryCurrency] = useState('XAF');
  const [salaryPeriod, setSalaryPeriod] = useState<'HOUR' | 'DAY' | 'WEEK' | 'MONTH' | 'YEAR'>('MONTH');
  const [error, setError] = useState<string | null>(null);

  // Additional fields for enhanced job posting
  const [companyName, setCompanyName] = useState('');
  const [companyLogoUrl, setCompanyLogoUrl] = useState('');
  const [workType, setWorkType] = useState('onsite');
  const [jobType, setJobType] = useState('job');
  const [visibility, setVisibility] = useState('public');
  const [internshipTrack, setInternshipTrack] = useState('');
  const [internshipRequirements, setInternshipRequirements] = useState(
    createEmptyInternshipRequirementsFormState()
  );
  const [uploading, setUploading] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Apply method fields
  const [applyMethod, setApplyMethod] = useState<ApplyMethod>('joblinca');
  const [externalApplyUrl, setExternalApplyUrl] = useState('');
  const [applyEmail, setApplyEmail] = useState('');
  const [applyPhone, setApplyPhone] = useState('');
  const [applyWhatsapp, setApplyWhatsapp] = useState('');
  // Default deadline so jobs don't stay listed forever; editable/clearable
  const [closesAt, setClosesAt] = useState(() => buildDefaultDeadline(45));

  // Custom screening questions
  const [customQuestions, setCustomQuestions] = useState<CustomQuestion[]>([]);
  const [showAIGenerator, setShowAIGenerator] = useState(false);

  // AI description generation
  const [generatingDescription, setGeneratingDescription] = useState(false);

  // Gate access based on role. Recruiters and active admins can post jobs.
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [postingMode, setPostingMode] = useState<'recruiter' | 'admin' | null>(null);
  const [postingTarget, setPostingTarget] = useState<'joblinca' | 'recruiter'>('joblinca');
  const [recruiterOptions, setRecruiterOptions] = useState<RecruiterOption[]>([]);
  const [selectedRecruiterId, setSelectedRecruiterId] = useState('');
  const [loadingRecruiters, setLoadingRecruiters] = useState(false);
  const [recruiterProfileDefaults, setRecruiterProfileDefaults] = useState<RecruiterProfileDefaults | null>(null);
  const [fieldEdited, setFieldEdited] = useState({
    companyName: false,
    companyLogoUrl: false,
    applyEmail: false,
    applyPhone: false,
    applyWhatsapp: false,
  });
  const lastAppliedDefaultsRef = useRef<RecruiterDefaultSnapshot | null>(null);

  // ── Draft persistence: a 25-field form must survive refreshes ─────────────
  const JOB_DRAFT_KEY = 'joblinca-job-post-draft';
  const WIZARD_STEPS = ['Basics', 'Details', 'Application', 'Review'] as const;
  const [wizardStep, setWizardStep] = useState(0);
  const [draftRestored, setDraftRestored] = useState(false);
  const draftHydratedRef = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(JOB_DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as { fields?: Record<string, unknown> };
        const f = draft.fields || {};
        const str = (key: string) => (typeof f[key] === 'string' ? (f[key] as string) : null);

        if (str('title')) setTitle(str('title')!);
        if (str('description')) setDescription(str('description')!);
        if (str('location')) setLocation(str('location')!);
        if (str('salary')) setSalary(str('salary')!);
        if (str('salaryMin')) setSalaryMin(str('salaryMin')!);
        if (str('salaryMax')) setSalaryMax(str('salaryMax')!);
        if (str('salaryCurrency')) setSalaryCurrency(str('salaryCurrency')!);
        if (
          typeof f.salaryPeriod === 'string' &&
          ['HOUR', 'DAY', 'WEEK', 'MONTH', 'YEAR'].includes(f.salaryPeriod)
        ) {
          setSalaryPeriod(f.salaryPeriod as 'HOUR' | 'DAY' | 'WEEK' | 'MONTH' | 'YEAR');
        }
        if (str('companyName')) setCompanyName(str('companyName')!);
        if (str('companyLogoUrl')) setCompanyLogoUrl(str('companyLogoUrl')!);
        if (str('workType')) setWorkType(str('workType')!);
        if (str('jobType')) setJobType(str('jobType')!);
        if (str('visibility')) setVisibility(str('visibility')!);
        if (str('internshipTrack')) setInternshipTrack(str('internshipTrack')!);
        if (f.internshipRequirements && typeof f.internshipRequirements === 'object') {
          setInternshipRequirements({
            ...createEmptyInternshipRequirementsFormState(),
            ...(f.internshipRequirements as Record<string, unknown>),
          } as ReturnType<typeof createEmptyInternshipRequirementsFormState>);
        }
        if (typeof f.applyMethod === 'string') setApplyMethod(f.applyMethod as ApplyMethod);
        if (str('externalApplyUrl')) setExternalApplyUrl(str('externalApplyUrl')!);
        if (str('applyEmail')) setApplyEmail(str('applyEmail')!);
        if (str('applyPhone')) setApplyPhone(str('applyPhone')!);
        if (str('applyWhatsapp')) setApplyWhatsapp(str('applyWhatsapp')!);
        if (typeof f.closesAt === 'string') setClosesAt(f.closesAt);
        if (Array.isArray(f.customQuestions)) {
          setCustomQuestions(f.customQuestions as CustomQuestion[]);
        }
        if (typeof f.wizardStep === 'number' && f.wizardStep >= 0 && f.wizardStep <= 3) {
          setWizardStep(Math.floor(f.wizardStep));
        }

        // Restored values must not be clobbered by recruiter profile defaults
        setFieldEdited({
          companyName: Boolean(str('companyName')),
          companyLogoUrl: Boolean(str('companyLogoUrl')),
          applyEmail: Boolean(str('applyEmail')),
          applyPhone: Boolean(str('applyPhone')),
          applyWhatsapp: Boolean(str('applyWhatsapp')),
        });

        setDraftRestored(true);
      }
    } catch {
      // Corrupt draft — start clean
    }
    draftHydratedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const draftSnapshot = JSON.stringify({
    title,
    description,
    location,
    salary,
    salaryMin,
    salaryMax,
    salaryCurrency,
    salaryPeriod,
    companyName,
    companyLogoUrl,
    workType,
    jobType,
    visibility,
    internshipTrack,
    internshipRequirements,
    applyMethod,
    externalApplyUrl,
    applyEmail,
    applyPhone,
    applyWhatsapp,
    closesAt,
    customQuestions,
    wizardStep,
  });

  useEffect(() => {
    if (!draftHydratedRef.current) return;
    const timeout = setTimeout(() => {
      try {
        const fields = JSON.parse(draftSnapshot) as Record<string, unknown>;
        const hasContent =
          Boolean((fields.title as string)?.trim()) ||
          Boolean((fields.description as string)?.trim());
        if (hasContent) {
          localStorage.setItem(JOB_DRAFT_KEY, JSON.stringify({ savedAt: Date.now(), fields }));
        } else {
          localStorage.removeItem(JOB_DRAFT_KEY);
        }
      } catch {
        // storage unavailable — autosave is best-effort
      }
    }, 600);
    return () => clearTimeout(timeout);
  }, [draftSnapshot]);

  function clearJobDraft() {
    try {
      localStorage.removeItem(JOB_DRAFT_KEY);
    } catch {
      // ignore
    }
  }

  function discardDraftAndReset() {
    clearJobDraft();
    window.location.reload();
  }
  // ──────────────────────────────────────────────────────────────────────────

  function markFieldEdited(
    field: 'companyName' | 'companyLogoUrl' | 'applyEmail' | 'applyPhone' | 'applyWhatsapp'
  ) {
    setFieldEdited((current) =>
      current[field] ? current : { ...current, [field]: true }
    );
  }

  function buildDefaultDeadline(daysFromNow: number) {
    const next = new Date();
    next.setDate(next.getDate() + daysFromNow);
    return next.toISOString().split('T')[0];
  }

  function applyPostingStarter(
    starter:
      | 'standard_job'
      | 'remote_job'
      | 'education_internship'
      | 'professional_internship'
  ) {
    setError(null);

    switch (starter) {
      case 'standard_job':
        handleJobTypeChange('job');
        setWorkType('onsite');
        setVisibility('public');
        setApplyMethod('joblinca');
        setSalaryPeriod('MONTH');
        setClosesAt(buildDefaultDeadline(30));
        break;
      case 'remote_job':
        handleJobTypeChange('job');
        setWorkType('remote');
        setVisibility('public');
        setApplyMethod('joblinca');
        setSalaryPeriod('MONTH');
        setClosesAt(buildDefaultDeadline(30));
        break;
      case 'education_internship':
        handleJobTypeChange('internship');
        handleInternshipTrackChange('education');
        setWorkType('onsite');
        setVisibility('public');
        setApplyMethod('joblinca');
        setSalaryPeriod('MONTH');
        setClosesAt(buildDefaultDeadline(21));
        break;
      case 'professional_internship':
        handleJobTypeChange('internship');
        handleInternshipTrackChange('professional');
        setWorkType('onsite');
        setVisibility('public');
        setApplyMethod('joblinca');
        setSalaryPeriod('MONTH');
        setClosesAt(buildDefaultDeadline(21));
        break;
    }
  }

  useEffect(() => {
    async function checkRole() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          // redirect unauthenticated users to login with redirect back to this page
          router.replace('/auth/login?redirect=/jobs/new');
          return;
        }
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('role, admin_type')
          .eq('id', user.id)
          .single();

        if (profileError) {
          console.error('Profile fetch error:', profileError);
          setError(tRef.current('jobPost.err.verifyAccount'));
          setLoading(false);
          return;
        }

        const isActiveAdmin = Boolean(
          profile?.admin_type && ACTIVE_ADMIN_TYPES.includes(profile.admin_type)
        );

        if (profile && (profile.role === 'recruiter' || isActiveAdmin)) {
          setPostingMode(isActiveAdmin ? 'admin' : 'recruiter');
          setAllowed(true);

          if (profile.role === 'recruiter') {
            const { data: recruiterProfile, error: recruiterProfileError } = await supabase
              .from('recruiter_profiles')
              .select('company_name, company_logo_url, contact_email, contact_phone')
              .eq('user_id', user.id)
              .maybeSingle();

            if (recruiterProfileError) {
              console.error('Recruiter profile fetch error:', recruiterProfileError);
            } else if (recruiterProfile) {
              setRecruiterProfileDefaults({
                companyName: recruiterProfile.company_name || null,
                companyLogoUrl: recruiterProfile.company_logo_url || null,
                contactEmail: recruiterProfile.contact_email || null,
                contactPhone: recruiterProfile.contact_phone || null,
              });
            }
          }

          if (isActiveAdmin) {
            setLoadingRecruiters(true);

            const [{ data: recruiters, error: recruitersError }, { data: recruiterProfiles, error: recruiterProfilesError }] =
              await Promise.all([
                supabase
                  .from('profiles')
                  .select('id, full_name, first_name, last_name, email')
                  .eq('role', 'recruiter')
                  .order('created_at', { ascending: false }),
                supabase
                  .from('recruiter_profiles')
                  .select('user_id, company_name, company_logo_url, contact_email, contact_phone'),
              ]);

            if (recruitersError || recruiterProfilesError) {
              console.error('Recruiter list fetch error:', recruitersError || recruiterProfilesError);
              setError(tRef.current('jobPost.err.loadRecruiters'));
            } else {
              const recruiterProfileByUserId = new Map<
                string,
                {
                  companyName: string | null;
                  companyLogoUrl: string | null;
                  contactEmail: string | null;
                  contactPhone: string | null;
                }
              >();
              (recruiterProfiles || []).forEach((row: any) => {
                recruiterProfileByUserId.set(row.user_id, {
                  companyName: row.company_name || null,
                  companyLogoUrl: row.company_logo_url || null,
                  contactEmail: row.contact_email || null,
                  contactPhone: row.contact_phone || null,
                });
              });

              const options = (recruiters || []).map((recruiter: any) => ({
                id: recruiter.id,
                label: formatRecruiterLabel(
                  recruiter,
                  recruiterProfileByUserId.get(recruiter.id)?.companyName || null,
                  tRef.current('jobPost.unknownRecruiter')
                ),
                companyName: recruiterProfileByUserId.get(recruiter.id)?.companyName || null,
                companyLogoUrl:
                  recruiterProfileByUserId.get(recruiter.id)?.companyLogoUrl || null,
                contactEmail: recruiterProfileByUserId.get(recruiter.id)?.contactEmail || null,
                contactPhone: recruiterProfileByUserId.get(recruiter.id)?.contactPhone || null,
              }));

              setRecruiterOptions(options);
              setSelectedRecruiterId(options[0]?.id || '');
            }

            setLoadingRecruiters(false);
          }
        } else {
          // Redirect non‑recruiters to dashboard with message
          console.log('User role/admin:', profile?.role, profile?.admin_type, '- cannot post jobs');
          router.replace('/dashboard');
        }
      } catch (err) {
        console.error('Role check error:', err);
        // On error, show error instead of redirecting
        setError(tRef.current('jobPost.err.verifyPermissions'));
        setLoadingRecruiters(false);
      } finally {
        setLoading(false);
      }
    }
    checkRole();
  }, [supabase, router]);

  const selectedRecruiterProfile =
    postingMode === 'admin' && postingTarget === 'recruiter'
      ? recruiterOptions.find((option) => option.id === selectedRecruiterId) || null
      : null;

  const selectedRecruiterMissingFields =
    selectedRecruiterProfile
      ? [
          !selectedRecruiterProfile.companyName ? t('jobPost.missing.companyName') : null,
          !selectedRecruiterProfile.contactEmail ? t('jobPost.missing.contactEmail') : null,
          !selectedRecruiterProfile.contactPhone ? t('jobPost.missing.contactPhone') : null,
        ].filter(Boolean)
      : [];

  useEffect(() => {
    const activeProfileDefaults: RecruiterProfileDefaults | null = selectedRecruiterProfile
      ? {
          companyName: selectedRecruiterProfile.companyName,
          companyLogoUrl: selectedRecruiterProfile.companyLogoUrl,
          contactEmail: selectedRecruiterProfile.contactEmail,
          contactPhone: selectedRecruiterProfile.contactPhone,
        }
      : recruiterProfileDefaults;
    const activeDefaults = buildRecruiterDefaultSnapshot(activeProfileDefaults);
    const previousDefaults = lastAppliedDefaultsRef.current;

    if (!activeDefaults) {
      lastAppliedDefaultsRef.current = null;
      return;
    }

    if (
      !fieldEdited.companyName &&
      shouldSyncUneditedField(companyName, previousDefaults?.companyName || '') &&
      companyName !== activeDefaults.companyName
    ) {
      setCompanyName(activeDefaults.companyName);
    }

    if (
      !fieldEdited.companyLogoUrl &&
      shouldSyncUneditedField(companyLogoUrl, previousDefaults?.companyLogoUrl || '') &&
      companyLogoUrl !== activeDefaults.companyLogoUrl
    ) {
      setCompanyLogoUrl(activeDefaults.companyLogoUrl);
    }

    if (
      !fieldEdited.applyEmail &&
      shouldSyncUneditedField(applyEmail, previousDefaults?.applyEmail || '') &&
      applyEmail !== activeDefaults.applyEmail
    ) {
      setApplyEmail(activeDefaults.applyEmail);
    }

    if (
      !fieldEdited.applyPhone &&
      shouldSyncUneditedField(applyPhone, previousDefaults?.applyPhone || '') &&
      applyPhone !== activeDefaults.applyPhone
    ) {
      setApplyPhone(activeDefaults.applyPhone);
    }

    if (
      !fieldEdited.applyWhatsapp &&
      shouldSyncUneditedField(applyWhatsapp, previousDefaults?.applyWhatsapp || '') &&
      applyWhatsapp !== activeDefaults.applyWhatsapp
    ) {
      setApplyWhatsapp(activeDefaults.applyWhatsapp);
    }

    lastAppliedDefaultsRef.current = activeDefaults;
  }, [
    selectedRecruiterProfile,
    recruiterProfileDefaults,
    fieldEdited,
    companyName,
    companyLogoUrl,
    applyEmail,
    applyPhone,
    applyWhatsapp,
  ]);

  const internshipPreset = getInternshipTrackPostingPreset(internshipTrack as InternshipTrack | '');
  // Mirrors getOpportunityTypeLabel(): job | internship | eduInternship | proInternship | gig
  const opportunityKey =
    jobType === 'internship'
      ? internshipTrack === 'education'
        ? 'eduInternship'
        : internshipTrack === 'professional'
          ? 'proInternship'
          : 'internship'
      : jobType === 'gig'
        ? 'gig'
        : 'job';
  const titlePlaceholder = internshipPreset
    ? t(`jobPost.preset.${internshipPreset.track}.titlePlaceholder`)
    : t(jobType === 'gig' ? 'jobPost.titlePlaceholder.gig' : 'jobPost.titlePlaceholder.job');
  const descriptionPrompt = internshipPreset
    ? t(`jobPost.preset.${internshipPreset.track}.descriptionPrompt`)
    : t('jobPost.descriptionPrompt.default');
  const postingTrustSignals = [
    {
      key: 'companyName',
      label: t('jobPost.trust.companyName'),
      done: Boolean(companyName.trim()),
    },
    {
      key: 'companyLogo',
      label: t('jobPost.trust.companyLogo'),
      done: Boolean(companyLogoUrl),
    },
    {
      key: 'salaryRange',
      label: t('jobPost.trust.salaryRange'),
      done: Boolean(salaryMin || salaryMax),
    },
    {
      key: 'deadline',
      label: t('jobPost.trust.deadline'),
      done: Boolean(closesAt),
    },
    {
      key: 'nativeApply',
      label: t('jobPost.trust.nativeApply'),
      done: applyMethod === 'joblinca',
    },
    {
      key: 'description',
      label: t('jobPost.trust.description'),
      done: description.trim().length >= 160,
    },
  ];
  const completedTrustSignals = postingTrustSignals.filter((signal) => signal.done).length;

  function handleJobTypeChange(nextJobType: string) {
    setJobType(nextJobType);

    if (nextJobType !== 'internship') {
      setInternshipTrack('');
      setInternshipRequirements(createEmptyInternshipRequirementsFormState());
    }
  }

  function handleInternshipTrackChange(nextTrack: InternshipTrack | '') {
    setInternshipTrack(nextTrack);
    setInternshipRequirements((current) => applyInternshipTrackPreset(current, nextTrack));
  }

  /**
   * Handle file upload and invoke the parse API.  When a file is selected
   * the file is uploaded via FormData to /api/parse-job.  The response
   * is used to prefill the title and description fields.  Parsing
   * failures are silently ignored to avoid disrupting the form flow.
   */
  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setUploading(true);
    try {
      const res = await fetch('/api/parse-job', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        if (data.title) setTitle(data.title);
        if (data.description) setDescription(data.description);
      }
    } catch {
      // ignore parse errors
    } finally {
      setUploading(false);
    }
  }

  async function handleGenerateDescription() {
    if (!title) {
      setError(t('jobPost.err.titleFirst'));
      return;
    }
    setGeneratingDescription(true);
    setError(null);
    try {
      const res = await fetch('/api/jobs/generate-description', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobTitle: title,
          companyName: companyName || undefined,
          seedDescription: description || undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.description) {
          setDescription(data.description);
        }
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data?.error || t('jobPost.err.generateDescription'));
      }
    } catch {
      setError(t('jobPost.err.generateDescriptionRetry'));
    } finally {
      setGeneratingDescription(false);
    }
  }

  async function handleLogoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !postingMode) {
      return;
    }

    setUploadingLogo(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('logo', file);

      const res = await fetch(
        postingMode === 'admin' ? '/api/admin/jobs/logo' : '/api/profile/logo',
        {
          method: 'POST',
          body: formData,
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || t('jobPost.err.uploadLogo'));
      }

      setCompanyLogoUrl((data.logoUrl as string) || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('jobPost.err.uploadLogo'));
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  }

  /** Returns the apply-method validation error, or null when valid. */
  function validateApplyMethodFields(): string | null {
    if (applyMethod === 'external_url' && !externalApplyUrl) {
      return t('jobPost.err.externalUrl');
    }
    if (applyMethod === 'email' && !applyEmail) {
      return t('jobPost.err.email');
    }
    if (applyMethod === 'phone' && !applyPhone) {
      return t('jobPost.err.phone');
    }
    if (applyMethod === 'whatsapp' && !applyWhatsapp) {
      return t('jobPost.err.whatsapp');
    }
    if (
      applyMethod === 'multiple' &&
      !externalApplyUrl.trim() &&
      !applyEmail.trim() &&
      !applyPhone.trim() &&
      !applyWhatsapp.trim()
    ) {
      return t('jobPost.err.multiple');
    }
    return null;
  }

  function goToWizardStep(nextStep: number) {
    setError(null);
    setWizardStep(Math.max(0, Math.min(WIZARD_STEPS.length - 1, nextStep)));
  }

  function handleWizardNext() {
    if (wizardStep === 0) {
      if (!title.trim()) {
        setError(t('jobPost.err.titleBeforeContinue'));
        return;
      }
      if (!description.trim()) {
        setError(t('jobPost.err.descriptionBeforeContinue'));
        return;
      }
    }
    if (wizardStep === 1) {
      if (jobType === 'internship' && !internshipTrack) {
        setError(t('jobPost.err.internshipTrack'));
        return;
      }
      if (salaryMin.trim() && salaryMax.trim() && Number(salaryMin) > Number(salaryMax)) {
        setError(t('jobPost.err.salaryRange'));
        return;
      }
    }
    if (wizardStep === 2) {
      const applyError = validateApplyMethodFields();
      if (applyError) {
        setError(applyError);
        return;
      }
    }
    goToWizardStep(wizardStep + 1);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (uploadingLogo) {
      setError(t('jobPost.err.logoUploading'));
      return;
    }

    // The form uses noValidate (steps hide inputs), so required checks are here
    if (!title.trim() || !description.trim()) {
      setError(!title.trim() ? t('jobPost.err.titleRequired') : t('jobPost.err.descriptionRequired'));
      setWizardStep(0);
      return;
    }

    const applyError = validateApplyMethodFields();
    if (applyError) {
      setError(applyError);
      setWizardStep(2);
      return;
    }

    if (
      postingMode === 'admin' &&
      postingTarget === 'recruiter' &&
      !selectedRecruiterId
    ) {
      setError(t('jobPost.err.selectRecruiter'));
      return;
    }

    if (jobType === 'internship' && !internshipTrack) {
      setError(t('jobPost.err.internshipTrack'));
      setWizardStep(1);
      return;
    }

    if (
      salaryMin.trim() &&
      salaryMax.trim() &&
      Number(salaryMin) > Number(salaryMax)
    ) {
      setError(t('jobPost.err.salaryRange'));
      setWizardStep(1);
      return;
    }

    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title,
          description,
          location,
          salary,
          salaryMin: salaryMin || undefined,
          salaryMax: salaryMax || undefined,
          salaryCurrency,
          salaryPeriod,
          companyName: companyName || undefined,
          companyLogoUrl: companyLogoUrl || undefined,
          workType,
          jobType,
          visibility,
          internshipTrack: jobType === 'internship' ? internshipTrack : undefined,
          internshipRequirements:
            jobType === 'internship'
              ? buildInternshipRequirementsPayload(internshipRequirements)
              : undefined,
          customQuestions: customQuestions.length > 0 ? customQuestions : undefined,
          applyMethod,
          externalApplyUrl: externalApplyUrl || undefined,
          applyEmail: applyEmail || undefined,
          applyPhone: applyPhone || undefined,
          applyWhatsapp: applyWhatsapp || undefined,
          closesAt: closesAt || undefined,
          recruiterId:
            postingMode === 'admin' && postingTarget === 'recruiter'
              ? selectedRecruiterId
              : undefined,
        }),
      });
      if (res.ok) {
        const { id } = await res.json();
        clearJobDraft();
        if (postingMode === 'recruiter') {
          router.push(`/dashboard/recruiter/jobs/${id}?created=1`);
        } else {
          router.push(`/jobs/${id}`);
        }
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data?.error || t('jobPost.err.createJob'));
      }
    } catch (err) {
      setError(t('jobPost.err.unexpected'));
    }
  }

  // Show loading spinner while checking access
  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <svg
            className="animate-spin w-12 h-12 text-blue-500"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <p className="text-gray-400">{t('jobPost.loading')}</p>
        </div>
      </main>
    );
  }

  // Show error if permission check failed
  if (error && !allowed) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/20 flex items-center justify-center">
            <svg
              className="w-8 h-8 text-red-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-100 mb-2">
            {t('jobPost.accessError')}
          </h2>
          <p className="text-gray-400 mb-6">{error}</p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => router.push('/auth/login?redirect=/jobs/new')}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              {t('jobPost.logIn')}
            </button>
            <button
              onClick={() => router.push('/dashboard')}
              className="px-6 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
            >
              {t('jobPost.goDashboard')}
            </button>
          </div>
        </div>
      </main>
    );
  }

  // Redirect handled in useEffect - show nothing briefly while redirecting
  if (!allowed) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <svg
            className="animate-spin w-12 h-12 text-blue-500"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <p className="text-gray-400">{t('jobPost.redirecting')}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-2xl mx-auto p-6 text-gray-100">
      <h1 className="text-2xl font-bold mb-4">{t(`jobPost.heading.${opportunityKey}`)}</h1>
      {error && <p className="text-red-500 mb-4">{error}</p>}
      {postingMode === 'recruiter' && (
        <div className="mb-4 space-y-3">
          <div className="rounded-lg border border-yellow-700/50 bg-yellow-900/20 p-4 text-sm text-yellow-200">
            {t('jobPost.reviewNotice')}
          </div>
          <div className="rounded-lg border border-green-700/50 bg-green-900/20 p-4 text-sm text-green-200">
            {t('jobPost.freePost')}
          </div>
        </div>
      )}
      {postingMode === 'admin' && (
        <div className="mb-4 rounded-lg border border-blue-700/50 bg-blue-900/20 p-4">
          <p className="text-sm text-blue-200 mb-3">
            {t('jobPost.admin.choose')}
          </p>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm text-gray-200">
              <input
                type="radio"
                name="postingTarget"
                value="joblinca"
                checked={postingTarget === 'joblinca'}
                onChange={() => setPostingTarget('joblinca')}
                className="h-4 w-4"
              />
              {t('jobPost.admin.postForJoblinca')}
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-200">
              <input
                type="radio"
                name="postingTarget"
                value="recruiter"
                checked={postingTarget === 'recruiter'}
                onChange={() => setPostingTarget('recruiter')}
                className="h-4 w-4"
              />
              {t('jobPost.admin.postOnBehalf')}
            </label>
          </div>
          {postingTarget === 'recruiter' && (
            <div className="mt-3">
              <label className="block text-sm font-medium text-gray-300 mb-1">
                {t('jobPost.admin.recruiterManager')}
              </label>
              <select
                value={selectedRecruiterId}
                onChange={(e) => setSelectedRecruiterId(e.target.value)}
                disabled={loadingRecruiters}
                className="w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
              >
                <option value="">
                  {loadingRecruiters ? t('jobPost.admin.loadingRecruiters') : t('jobPost.admin.selectRecruiter')}
                </option>
                {recruiterOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-400 mt-1">
                {t('jobPost.admin.recruiterCanManage')}
              </p>
              {selectedRecruiterProfile && (
                <div className="mt-3 rounded-lg border border-gray-700 bg-gray-800/70 p-3 text-sm text-gray-200">
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-gray-400">{t('jobPost.admin.company')}</p>
                      <p className="mt-1 text-white">
                        {selectedRecruiterProfile.companyName || t('jobPost.admin.notSet')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-gray-400">{t('jobPost.admin.primaryContact')}</p>
                      <p className="mt-1 text-white">
                        {selectedRecruiterProfile.contactEmail || selectedRecruiterProfile.contactPhone || t('jobPost.admin.notSet')}
                      </p>
                    </div>
                  </div>
                  {selectedRecruiterMissingFields.length > 0 && (
                    <p className="mt-3 text-xs text-amber-300">
                      {t('jobPost.admin.missing', { fields: selectedRecruiterMissingFields.join(', ') })}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {/* Use lighter card and input backgrounds for better readability */}
      {draftRestored && (
        <div className="mb-4 flex items-center justify-between gap-3 p-3 bg-blue-900/30 border border-blue-700 rounded-lg text-sm text-blue-300">
          <span>{t('jobPost.draftRestored')}</span>
          <button
            type="button"
            onClick={discardDraftAndReset}
            className="text-blue-300 hover:text-white underline whitespace-nowrap"
          >
            {t('jobPost.startFresh')}
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4 bg-gray-700 p-6 rounded-lg shadow-md">
        {/* Wizard stepper */}
        <div className="flex items-center gap-2 flex-wrap border-b border-gray-600 pb-4">
          {WIZARD_STEPS.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => goToWizardStep(i)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm transition-colors ${
                wizardStep === i
                  ? 'bg-blue-600 text-white'
                  : i < wizardStep
                    ? 'bg-emerald-900/40 text-emerald-300 hover:bg-emerald-900/60'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-600'
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs ${
                  wizardStep === i
                    ? 'bg-white/20'
                    : i < wizardStep
                      ? 'bg-emerald-500/30'
                      : 'bg-gray-700'
                }`}
              >
                {i < wizardStep ? '✓' : i + 1}
              </span>
              {t(`jobPost.step.${i}`)}
            </button>
          ))}
        </div>

        <div className={wizardStep === 0 ? 'space-y-4' : 'hidden'}>
        <div className="rounded-xl border border-blue-700/50 bg-blue-900/20 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">{t('jobPost.quickSetup')}</h2>
              <p className="mt-1 text-sm text-blue-200">
                {t('jobPost.quickSetupDesc')}
              </p>
            </div>
            <p className="text-xs uppercase tracking-[0.18em] text-blue-200/70">
              {t('jobPost.recommendedPath')}
            </p>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {[
              {
                key: 'standard_job',
                title: t('jobPost.starter.standard_job.title'),
                description: t('jobPost.starter.standard_job.description'),
              },
              {
                key: 'remote_job',
                title: t('jobPost.starter.remote_job.title'),
                description: t('jobPost.starter.remote_job.description'),
              },
              {
                key: 'education_internship',
                title: t('jobPost.starter.education_internship.title'),
                description: t('jobPost.starter.education_internship.description'),
              },
              {
                key: 'professional_internship',
                title: t('jobPost.starter.professional_internship.title'),
                description: t('jobPost.starter.professional_internship.description'),
              },
            ].map((starter) => (
              <button
                key={starter.key}
                type="button"
                onClick={() => applyPostingStarter(starter.key as Parameters<typeof applyPostingStarter>[0])}
                className="rounded-lg border border-gray-600 bg-gray-800/70 p-4 text-left transition-colors hover:border-blue-400 hover:bg-gray-800"
              >
                <p className="font-medium text-white">{starter.title}</p>
                <p className="mt-1 text-sm text-gray-300">{starter.description}</p>
              </button>
            ))}
          </div>
        </div>

        </div>

        <div className={`rounded-xl border border-emerald-700/40 bg-emerald-900/20 p-4 ${wizardStep === 3 ? '' : 'hidden'}`}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">{t('jobPost.checklist.title')}</h2>
              <p className="mt-1 text-sm text-emerald-100/80">
                {t('jobPost.checklist.desc')}
              </p>
            </div>
            <span className="rounded-full bg-black/20 px-3 py-1 text-xs font-medium text-white">
              {t('jobPost.checklist.complete', { done: completedTrustSignals, total: postingTrustSignals.length })}
            </span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
            {postingTrustSignals.map((signal) => (
              <div
                key={signal.key}
                className={`rounded-lg border px-3 py-2 text-sm ${
                  signal.done
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
                    : 'border-gray-600 bg-gray-800/60 text-gray-300'
                }`}
              >
                <span className="mr-2 inline-block w-4 text-center">
                  {signal.done ? '✓' : '•'}
                </span>
                {signal.label}
              </div>
            ))}
          </div>
        </div>

        <div className={wizardStep === 0 ? 'space-y-4' : 'hidden'}>
        <div>
          <label className="block text-sm font-medium text-gray-300">{t('jobPost.uploadJd')}</label>
          <input
            type="file"
            accept=".pdf,.doc,.docx,.txt"
            onChange={handleFileChange}
            className="mt-1 w-full text-gray-100"
          />
          {uploading && <p className="text-sm text-gray-400 mt-1">{t('jobPost.parsing')}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300">{t(`jobPost.titleLabel.${opportunityKey}`)}</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500 placeholder-gray-500"
            placeholder={titlePlaceholder}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300">{t('jobPost.companyName')}</label>
          <input
            type="text"
            value={companyName}
            onChange={(e) => {
              markFieldEdited('companyName');
              setCompanyName(e.target.value);
            }}
            className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500 placeholder-gray-500"
            placeholder={t('jobPost.companyNamePlaceholder')}
          />
          <p className="text-xs text-gray-500 mt-2">
            {t('jobPost.companyNameHint')}
          </p>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300">{t('jobPost.companyLogo')}</label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleLogoChange}
            disabled={uploadingLogo}
            className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
          />
          <p className="text-xs text-gray-400 mt-2">
            {t('jobPost.companyLogoHint')}
          </p>
          {uploadingLogo && <p className="text-sm text-blue-400 mt-2">{t('jobPost.uploadingLogo')}</p>}
          {companyLogoUrl && (
            <div className="mt-3 flex items-center gap-4 rounded-lg border border-gray-600 bg-gray-800/60 p-3">
              <Image
                src={companyLogoUrl}
                alt={t('jobPost.logoPreviewAlt')}
                width={56}
                height={56}
                className="h-14 w-14 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white">{t('jobPost.logoReady')}</p>
                <p className="truncate text-xs text-gray-400">{companyLogoUrl}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  markFieldEdited('companyLogoUrl');
                  setCompanyLogoUrl('');
                }}
                className="px-3 py-1.5 text-sm text-gray-300 hover:text-white transition-colors"
              >
                {t('jobPost.remove')}
              </button>
            </div>
          )}
        </div>
        </div>

        <div className={wizardStep === 1 ? 'space-y-4' : 'hidden'}>
        <div>
          <label className="block text-sm font-medium text-gray-300">{t('jobPost.location')}</label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500 placeholder-gray-500"
            placeholder={t('jobPost.locationPlaceholder')}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300">
            {t('jobPost.salaryRange')}
            <span className="text-gray-500 font-normal">{t('jobPost.salaryHint')}</span>
          </label>
          <div className="mt-1 grid grid-cols-2 gap-2">
            <input
              type="number"
              value={salaryMin}
              onChange={(e) => setSalaryMin(e.target.value)}
              className="px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500 placeholder-gray-500"
              min="0"
              placeholder="Min"
            />
            <input
              type="number"
              value={salaryMax}
              onChange={(e) => setSalaryMax(e.target.value)}
              className="px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500 placeholder-gray-500"
              min="0"
              placeholder="Max"
            />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <select
              value={salaryCurrency}
              onChange={(e) => setSalaryCurrency(e.target.value)}
              className="px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
            >
              <option value="XAF">XAF (FCFA)</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
              <option value="NGN">NGN</option>
            </select>
            <select
              value={salaryPeriod}
              onChange={(e) => setSalaryPeriod(e.target.value as typeof salaryPeriod)}
              className="px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
            >
              <option value="HOUR">{t('jobPost.period.HOUR')}</option>
              <option value="DAY">{t('jobPost.period.DAY')}</option>
              <option value="WEEK">{t('jobPost.period.WEEK')}</option>
              <option value="MONTH">{t('jobPost.period.MONTH')}</option>
              <option value="YEAR">{t('jobPost.period.YEAR')}</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300">{t('jobPost.workTypeLabel')}</label>
          <select
            value={workType}
            onChange={(e) => setWorkType(e.target.value)}
            className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
          >
            <option value="onsite">{t('jobPost.workType.onsite')}</option>
            <option value="remote">{t('jobPost.workType.remote')}</option>
            <option value="hybrid">{t('jobPost.workType.hybrid')}</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300">{t('jobPost.opportunityType')}</label>
          <select
            value={jobType}
            onChange={(e) => handleJobTypeChange(e.target.value)}
            className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
          >
            <option value="job">{t('jobPost.jobType.job')}</option>
            <option value="internship">{t('jobPost.jobType.internship')}</option>
            <option value="gig">{t('jobPost.jobType.gig')}</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-300">{t('jobPost.visibilityLabel')}</label>
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
            className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
          >
            <option value="public">{t('jobPost.visibility.public')}</option>
            <option value="talent_only">{t('jobPost.visibility.talent_only')}</option>
          </select>
        </div>
        <InternshipConfigurationFields
          jobType={jobType}
          visibility={visibility}
          internshipTrack={internshipTrack}
          requirements={internshipRequirements}
          onInternshipTrackChange={handleInternshipTrackChange}
          onRequirementsChange={setInternshipRequirements}
        />
        {jobType === 'internship' && internshipPreset && (
          <div className="rounded-lg border border-emerald-700/50 bg-emerald-900/20 p-4 text-sm text-emerald-100">
            {t('jobPost.nativeRecommended', {
              label: t(`jobPost.preset.${internshipPreset.track}.label`).toLowerCase(),
            })}
          </div>
        )}
        </div>

        <div className={wizardStep === 0 ? 'space-y-4' : 'hidden'}>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-sm font-medium text-gray-300">{t(`jobPost.descLabel.${opportunityKey}`)}</label>
            <button
              type="button"
              onClick={handleGenerateDescription}
              disabled={generatingDescription}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white rounded-md transition-colors"
            >
              {generatingDescription ? (
                <>
                  <svg className="animate-spin w-3.5 h-3.5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  {t('jobPost.generating')}
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  {t('jobPost.generateWithAi')}
                </>
              )}
            </button>
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500 placeholder-gray-500"
            placeholder={descriptionPrompt}
            rows={8}
            required
          />
          <p className="text-xs text-gray-500 mt-1">
            {t('jobPost.descriptionTip')}
          </p>
        </div>

        </div>

        <div className={wizardStep === 2 ? 'space-y-4' : 'hidden'}>
        {/* Application Method Section */}
        <div className="border-t border-gray-600 pt-4 mt-4">
          <h3 className="text-lg font-medium text-gray-200 mb-4">{t('jobPost.applicationMethod')}</h3>
          <p className="text-sm text-gray-400 mb-4">
            {t('jobPost.chooseHow')}
          </p>

          <div>
            <label className="block text-sm font-medium text-gray-300">{t('jobPost.applyMethod')}</label>
            <select
              value={applyMethod}
              onChange={(e) => setApplyMethod(e.target.value as ApplyMethod)}
              className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
            >
              <option value="joblinca">{t('jobPost.method.joblinca')}</option>
              <option value="external_url">{t('jobPost.method.external_url')}</option>
              <option value="email">{t('jobPost.method.email')}</option>
              <option value="phone">{t('jobPost.method.phone')}</option>
              <option value="whatsapp">{t('jobPost.method.whatsapp')}</option>
              <option value="multiple">{t('jobPost.method.multiple')}</option>
            </select>
            <p className="text-xs text-gray-500 mt-1">
              {t(`jobPost.methodHint.${applyMethod}`)}
            </p>
            {applyMethod === 'joblinca' && (
              <p className="text-xs text-emerald-300 mt-2">
                {t('jobPost.recommendedNote')}
              </p>
            )}
          </div>

          {/* Conditional Fields Based on Apply Method */}
          {(applyMethod === 'external_url' || applyMethod === 'multiple') && (
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-300">
                {t('jobPost.externalUrl')} {applyMethod === 'external_url' && <span className="text-red-400">*</span>}
              </label>
              <input
                type="url"
                value={externalApplyUrl}
                onChange={(e) => setExternalApplyUrl(e.target.value)}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500 placeholder-gray-500"
                placeholder="https://yourcompany.com/careers/apply"
                required={applyMethod === 'external_url'}
              />
            </div>
          )}

          {(applyMethod === 'email' || applyMethod === 'multiple') && (
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-300">
                {t('jobPost.applicationEmail')} {applyMethod === 'email' && <span className="text-red-400">*</span>}
              </label>
              <input
                type="email"
                value={applyEmail}
                onChange={(e) => {
                  markFieldEdited('applyEmail');
                  setApplyEmail(e.target.value);
                }}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500 placeholder-gray-500"
                placeholder="careers@yourcompany.com"
                required={applyMethod === 'email'}
              />
            </div>
          )}

          {(applyMethod === 'phone' || applyMethod === 'multiple') && (
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-300">
                {t('jobPost.applicationPhone')} {applyMethod === 'phone' && <span className="text-red-400">*</span>}
              </label>
              <input
                type="tel"
                value={applyPhone}
                onChange={(e) => {
                  markFieldEdited('applyPhone');
                  setApplyPhone(e.target.value);
                }}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500 placeholder-gray-500"
                placeholder="+237 6XX XXX XXX"
                required={applyMethod === 'phone'}
              />
            </div>
          )}

          {(applyMethod === 'whatsapp' || applyMethod === 'multiple') && (
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-300">
                {t('jobPost.whatsappNumber')} {applyMethod === 'whatsapp' && <span className="text-red-400">*</span>}
              </label>
              <input
                type="tel"
                value={applyWhatsapp}
                onChange={(e) => {
                  markFieldEdited('applyWhatsapp');
                  setApplyWhatsapp(e.target.value);
                }}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500 placeholder-gray-500"
                placeholder={t('jobPost.whatsappPlaceholder')}
                required={applyMethod === 'whatsapp'}
              />
              <p className="text-xs text-gray-500 mt-1">{t('jobPost.countryCodeHint')}</p>
            </div>
          )}

          {applyMethod === 'multiple' && (
            <div className="mt-4 p-3 bg-blue-900/30 border border-blue-700 rounded-lg">
              <p className="text-sm text-blue-300">
                {t('jobPost.multipleNote')}
              </p>
            </div>
          )}

          <div className="mt-4">
            <label className="block text-sm font-medium text-gray-300">{t('jobPost.deadline')}</label>
            <input
              type="date"
              value={closesAt}
              onChange={(e) => setClosesAt(e.target.value)}
              className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
              min={new Date().toISOString().split('T')[0]}
            />
            <p className="text-xs text-gray-500 mt-1">
              {t('jobPost.deadlineHint')}
            </p>
          </div>
        </div>

        {/* Custom Screening Questions */}
        <QuestionBuilder
          questions={customQuestions}
          onChange={setCustomQuestions}
          onOpenAIGenerator={() => setShowAIGenerator(true)}
        />
        </div>

        {/* Preview: how the listing will look to seekers */}
        {wizardStep === 3 && (
          <div className="rounded-lg border border-blue-700 bg-gray-800 p-5">
            <p className="text-xs uppercase tracking-wide text-blue-400 mb-3">
              {t('jobPost.preview.header')}
            </p>
            <div className="flex items-start gap-3">
              {companyLogoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={companyLogoUrl}
                  alt={t('jobPost.preview.logoAlt')}
                  className="w-12 h-12 rounded object-contain bg-white/10 shrink-0"
                />
              )}
              <div className="min-w-0">
                <h3 className="text-xl font-semibold text-white">{title || t('jobPost.preview.title')}</h3>
                <p className="text-gray-400">{companyName || t('jobPost.preview.company')}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-3 text-xs">
              {location && (
                <span className="px-2 py-1 rounded-full bg-gray-700 text-gray-300">{location}</span>
              )}
              <span className="px-2 py-1 rounded-full bg-gray-700 text-gray-300">{t(`jobPost.workType.${workType}`)}</span>
              <span className="px-2 py-1 rounded-full bg-gray-700 text-gray-300">
                {jobType === 'internship' || jobType === 'gig' || jobType === 'job'
                  ? t(`jobPost.titleKind.${opportunityKey}`)
                  : jobType}
              </span>
              {(salaryMin || salaryMax || salary) && (
                <span className="px-2 py-1 rounded-full bg-green-900/40 text-green-300">
                  {salaryMin && salaryMax
                    ? `${Number(salaryMin).toLocaleString()}–${Number(salaryMax).toLocaleString()}`
                    : Number(salaryMin || salaryMax || salary).toLocaleString()}{' '}
                  {salaryCurrency}/{t(`jobPost.periodShort.${salaryPeriod}`)}
                </span>
              )}
              {closesAt && (
                <span className="px-2 py-1 rounded-full bg-yellow-900/40 text-yellow-300">
                  {t('jobPost.preview.closes', { date: closesAt })}
                </span>
              )}
            </div>
            <div className="mt-4 text-sm text-gray-300 whitespace-pre-wrap border-t border-gray-700 pt-4 max-h-80 overflow-y-auto">
              {description || t('jobPost.preview.description')}
            </div>
            {customQuestions.length > 0 && (
              <p className="mt-3 text-xs text-gray-500">
                {t(
                  customQuestions.length === 1
                    ? 'jobPost.preview.questions.one'
                    : 'jobPost.preview.questions.other',
                  { count: customQuestions.length }
                )}
              </p>
            )}
          </div>
        )}

        {/* Wizard navigation */}
        <div className="flex items-center justify-between border-t border-gray-600 pt-4">
          <button
            type="button"
            onClick={() => goToWizardStep(wizardStep - 1)}
            disabled={wizardStep === 0}
            className="px-4 py-2 rounded text-gray-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {t('jobPost.back')}
          </button>
          {wizardStep < WIZARD_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={handleWizardNext}
              className="bg-blue-600 text-white px-5 py-2 rounded hover:bg-blue-700 transition-colors"
            >
              {t('jobPost.next', { step: t(`jobPost.step.${wizardStep + 1}`) })}
            </button>
          ) : (
            <button
              type="submit"
              className="bg-green-600 text-white px-5 py-2 rounded hover:bg-green-700 transition-colors"
            >
              {postingMode === 'recruiter' ? t('jobPost.submitForReview') : t('jobPost.createJob')}
            </button>
          )}
        </div>
      </form>

      {/* AI Question Generator Modal */}
      {showAIGenerator && (
        <AIQuestionGenerator
          jobTitle={title}
          jobDescription={description}
          onClose={() => setShowAIGenerator(false)}
          onAddQuestions={(questions) => {
            setCustomQuestions((prev) => [...prev, ...questions]);
          }}
        />
      )}
    </main>
  );
}
