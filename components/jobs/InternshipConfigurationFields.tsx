'use client';

import {
  getInternshipTrackPostingPreset,
  type InternshipRequirementsFormState,
} from '@/lib/internship-posting';
import { defaultEligibleRolesForOpportunity, type InternshipTrack } from '@/lib/opportunities';
import { useTranslation } from '@/lib/i18n/context';

export {
  applyInternshipTrackPreset,
  buildInternshipRequirementsPayload,
  createEmptyInternshipRequirementsFormState,
  internshipRequirementsFormStateFromPayload,
} from '@/lib/internship-posting';

interface Props {
  jobType: string;
  visibility: string;
  internshipTrack: string;
  requirements: InternshipRequirementsFormState;
  onInternshipTrackChange: (next: InternshipTrack | '') => void;
  onRequirementsChange: (next: InternshipRequirementsFormState) => void;
}

export default function InternshipConfigurationFields({
  jobType,
  visibility,
  internshipTrack,
  requirements,
  onInternshipTrackChange,
  onRequirementsChange,
}: Props) {
  const { t } = useTranslation();

  if (jobType !== 'internship') {
    return null;
  }

  const updateField = <K extends keyof InternshipRequirementsFormState>(
    key: K,
    value: InternshipRequirementsFormState[K]
  ) => {
    onRequirementsChange({
      ...requirements,
      [key]: value,
    });
  };

  const preset = getInternshipTrackPostingPreset(internshipTrack as InternshipTrack | '');
  const eligibleRolesLabel =
    internshipTrack === 'education' || internshipTrack === 'professional'
      ? defaultEligibleRolesForOpportunity('internship', internshipTrack, visibility)
          .map((role) => t(role === 'job_seeker' ? 'jobPost.role.job_seeker' : 'jobPost.role.talent'))
          .join(', ')
      : '';

  return (
    <div className="border-t border-gray-600 pt-4 mt-4 space-y-4">
      <div>
        <h3 className="text-lg font-medium text-gray-200">{t('jobPost.intern.setup')}</h3>
        <p className="text-sm text-gray-400 mt-1">
          {t('jobPost.intern.setupDesc')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {(['education', 'professional'] as const).map((track) => {
          const optionPreset = getInternshipTrackPostingPreset(track);
          const isSelected = internshipTrack === track;

          return (
            <button
              key={track}
              type="button"
              onClick={() => onInternshipTrackChange(track)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                isSelected
                  ? 'border-blue-500 bg-blue-900/20'
                  : 'border-gray-700 bg-gray-800/60 hover:border-gray-500'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">{optionPreset && t(`jobPost.preset.${track}.label`)}</p>
                  <p className="mt-1 text-sm text-gray-400">{optionPreset && t(`jobPost.preset.${track}.summary`)}</p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    isSelected
                      ? 'bg-blue-500/20 text-blue-200'
                      : 'bg-gray-700 text-gray-300'
                  }`}
                >
                  {isSelected ? t('jobPost.intern.selected') : t('jobPost.intern.choose')}
                </span>
              </div>
              <p className="mt-3 text-xs text-gray-400">
                {t('jobPost.intern.defaultPipelineInline', {
                  pipeline: optionPreset ? t(`jobPost.preset.${track}.pipelineLabel`) : '',
                })}
              </p>
            </button>
          );
        })}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.type')}</label>
        <select
          value={internshipTrack}
          onChange={(event) => onInternshipTrackChange(event.target.value as InternshipTrack | '')}
          className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
        >
          <option value="">{t('jobPost.intern.selectType')}</option>
          <option value="education">{t('jobPost.preset.education.label')}</option>
          <option value="professional">{t('jobPost.preset.professional.label')}</option>
        </select>
      </div>

      {preset && (
        <div className="rounded-xl border border-blue-700/60 bg-blue-900/20 p-4 space-y-4">
          <div>
            <p className="text-sm font-semibold text-blue-100">{t(`jobPost.preset.${preset.track}.label`)}</p>
            <p className="mt-1 text-sm text-blue-200">{t(`jobPost.preset.${preset.track}.recruiterHint`)}</p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-blue-800/70 bg-slate-950/30 p-3">
              <p className="text-xs uppercase tracking-wide text-blue-300">{t('jobPost.intern.eligibleProfiles')}</p>
              <p className="mt-1 text-sm text-white">{eligibleRolesLabel}</p>
            </div>
            <div className="rounded-lg border border-blue-800/70 bg-slate-950/30 p-3">
              <p className="text-xs uppercase tracking-wide text-blue-300">{t('jobPost.intern.defaultPipeline')}</p>
              <p className="mt-1 text-sm text-white">{t(`jobPost.preset.${preset.track}.pipelineLabel`)}</p>
            </div>
          </div>

          <ul className="grid grid-cols-1 gap-2 md:grid-cols-3">
            {preset.highlights.map((_, index) => t(`jobPost.preset.${preset.track}.h${index}`)).map((highlight) => (
              <li
                key={highlight}
                className="rounded-lg border border-blue-800/50 bg-slate-950/20 px-3 py-2 text-sm text-blue-100"
              >
                {highlight}
              </li>
            ))}
          </ul>
        </div>
      )}

      {internshipTrack === 'education' && (
        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-300">
              {t('jobPost.intern.academicFilters')}
            </h4>
            <p className="mt-1 text-xs text-gray-400">
              {t('jobPost.intern.academicFiltersDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.targetSchools')}</label>
              <input
                type="text"
                value={requirements.allowedSchools}
                onChange={(event) => updateField('allowedSchools', event.target.value)}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
                placeholder="University of Buea, ENSPY"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.schoolYears')}</label>
              <input
                type="text"
                value={requirements.allowedSchoolYears}
                onChange={(event) => updateField('allowedSchoolYears', event.target.value)}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
                placeholder={t('jobPost.intern.schoolYearsPlaceholder')}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.fieldsOfStudy')}</label>
              <input
                type="text"
                value={requirements.allowedFieldsOfStudy}
                onChange={(event) => updateField('allowedFieldsOfStudy', event.target.value)}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
                placeholder={t('jobPost.intern.fieldsPlaceholderAcademic')}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.academicCalendar')}</label>
              <input
                type="text"
                value={requirements.academicCalendar}
                onChange={(event) => updateField('academicCalendar', event.target.value)}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
                placeholder={t('jobPost.intern.academicCalendarPlaceholder')}
              />
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-300">
              {t('jobPost.intern.placementControls')}
            </h4>
            <p className="mt-1 text-xs text-gray-400">
              {t('jobPost.intern.placementControlsDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-center gap-3 rounded-lg border border-gray-700 bg-gray-800/70 px-3 py-2">
              <input
                type="checkbox"
                checked={requirements.schoolRequired}
                onChange={(event) => updateField('schoolRequired', event.target.checked)}
              />
              <span className="text-sm text-gray-200">{t('jobPost.intern.schoolRequired')}</span>
            </label>
            <label className="flex items-center gap-3 rounded-lg border border-gray-700 bg-gray-800/70 px-3 py-2">
              <input
                type="checkbox"
                checked={requirements.creditBearing}
                onChange={(event) => updateField('creditBearing', event.target.checked)}
              />
              <span className="text-sm text-gray-200">{t('jobPost.intern.creditBearing')}</span>
            </label>
            <label className="flex items-center gap-3 rounded-lg border border-gray-700 bg-gray-800/70 px-3 py-2">
              <input
                type="checkbox"
                checked={requirements.requiresSchoolConvention}
                onChange={(event) => updateField('requiresSchoolConvention', event.target.checked)}
              />
              <span className="text-sm text-gray-200">{t('jobPost.intern.convention')}</span>
            </label>
            <label className="flex items-center gap-3 rounded-lg border border-gray-700 bg-gray-800/70 px-3 py-2">
              <input
                type="checkbox"
                checked={requirements.academicSupervisorRequired}
                onChange={(event) => updateField('academicSupervisorRequired', event.target.checked)}
              />
              <span className="text-sm text-gray-200">{t('jobPost.intern.supervisor')}</span>
            </label>
          </div>
        </div>
      )}

      {internshipTrack === 'professional' && (
        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-300">
              {t('jobPost.intern.workReadiness')}
            </h4>
            <p className="mt-1 text-xs text-gray-400">
              {t('jobPost.intern.workReadinessDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.fieldsOfStudy')}</label>
              <input
                type="text"
                value={requirements.allowedFieldsOfStudy}
                onChange={(event) => updateField('allowedFieldsOfStudy', event.target.value)}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
                placeholder={t('jobPost.intern.fieldsPlaceholderPro')}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.weeklyAvailability')}</label>
              <input
                type="text"
                value={requirements.expectedWeeklyAvailability}
                onChange={(event) => updateField('expectedWeeklyAvailability', event.target.value)}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
                placeholder={t('jobPost.intern.weeklyPlaceholder')}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.minProjects')}</label>
              <input
                type="number"
                min="0"
                value={requirements.minimumProjectCount}
                onChange={(event) => updateField('minimumProjectCount', event.target.value)}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.minBadges')}</label>
              <input
                type="number"
                min="0"
                value={requirements.minimumBadgeCount}
                onChange={(event) => updateField('minimumBadgeCount', event.target.value)}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.stipendType')}</label>
              <input
                type="text"
                value={requirements.stipendType}
                onChange={(event) => updateField('stipendType', event.target.value)}
                className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
                placeholder={t('jobPost.intern.stipendPlaceholder')}
              />
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-300">
              {t('jobPost.intern.hiringControls')}
            </h4>
            <p className="mt-1 text-xs text-gray-400">
              {t('jobPost.intern.hiringControlsDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-center gap-3 rounded-lg border border-gray-700 bg-gray-800/70 px-3 py-2">
              <input
                type="checkbox"
                checked={requirements.portfolioRequired}
                onChange={(event) => updateField('portfolioRequired', event.target.checked)}
              />
              <span className="text-sm text-gray-200">{t('jobPost.intern.portfolioRequired')}</span>
            </label>
            <label className="flex items-center gap-3 rounded-lg border border-gray-700 bg-gray-800/70 px-3 py-2">
              <input
                type="checkbox"
                checked={requirements.conversionPossible}
                onChange={(event) => updateField('conversionPossible', event.target.checked)}
              />
              <span className="text-sm text-gray-200">{t('jobPost.intern.conversionPossible')}</span>
            </label>
          </div>
        </div>
      )}

      {internshipTrack && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.gradYearMin')}</label>
            <input
              type="number"
              value={requirements.graduationYearMin}
              onChange={(event) => updateField('graduationYearMin', event.target.value)}
              className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
              placeholder="2025"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300">{t('jobPost.intern.gradYearMax')}</label>
            <input
              type="number"
              value={requirements.graduationYearMax}
              onChange={(event) => updateField('graduationYearMax', event.target.value)}
              className="mt-1 w-full px-3 py-2 bg-gray-800 text-gray-100 border border-gray-600 rounded focus:outline-none focus:ring focus:border-blue-500"
              placeholder="2028"
            />
          </div>
        </div>
      )}
    </div>
  );
}
