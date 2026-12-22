import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Button,
  FormField,
  SectionCard,
  SelectInput,
  TextArea,
  TextInput,
  Toggle,
} from '../../components/FormPrimitives';
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_ANSWER_TEMPLATES,
  ExportBundleSchema,
  type Profile,
  ProfileSchema,
  type ResumeMeta,
  type SavedAnswer,
  type Settings,
  createDefaultSettings,
  createEmptyProfile,
  migrateProfileData,
} from '../../schemas/profile';
import {
  TEMPLATE_PLACEHOLDERS,
  resolveTemplateBody,
} from '../../engine/templates';
import {
  clearSavedAnswers,
  deleteSavedAnswer,
  loadSavedAnswers,
  saveSavedAnswers,
  upsertSavedAnswer,
} from '../../storage/answers';
import { clearProfile, loadProfile, saveProfile } from '../../storage/profile';
import { deleteResume, loadResumeMeta, saveResume } from '../../storage/resume';
import {
  clearSettings,
  loadSettings,
  saveSettings,
} from '../../storage/settings';

type TabId =
  | 'personal'
  | 'links'
  | 'experience'
  | 'education'
  | 'projects'
  | 'skills'
  | 'preferences'
  | 'demographic'
  | 'resume'
  | 'answers'
  | 'templates'
  | 'settings'
  | 'data';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'personal', label: 'Personal' },
  { id: 'links', label: 'Links & Summary' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills & Languages' },
  { id: 'preferences', label: 'Preferences' },
  { id: 'demographic', label: 'Demographic & Consent' },
  { id: 'resume', label: 'Resume' },
  { id: 'answers', label: 'Saved Answers' },
  { id: 'templates', label: 'Answer Templates' },
  { id: 'settings', label: 'Settings' },
  { id: 'data', label: 'Import / Export' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('personal');
  const [profile, setProfile] = useState<Profile>(createEmptyProfile);
  const [settings, setSettings] = useState<Settings>(createDefaultSettings);
  const [answers, setAnswers] = useState<SavedAnswer[]>([]);
  const [resumeMeta, setResumeMeta] = useState<ResumeMeta | null>(null);

  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<
    'saved' | 'unsaved' | 'saving' | 'error'
  >('saved');
  const [validationErrors, setValidationErrors] = useState<
    Record<string, string>
  >({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);

  // New saved answer form
  const [newPattern, setNewPattern] = useState('');
  const [newAnswer, setNewAnswer] = useState('');

  const autosaveTimer = useRef<number | null>(null);
  const isInitialLoad = useRef(true);

  useEffect(() => {
    async function init() {
      const [p, s, a, r] = await Promise.all([
        loadProfile(),
        loadSettings(),
        loadSavedAnswers(),
        loadResumeMeta(),
      ]);
      setProfile(p);
      setSettings(s);
      setAnswers(a);
      setResumeMeta(r);
      setLoading(false);
      isInitialLoad.current = false;
    }
    void init();
  }, []);

  const persistProfile = useCallback(async (nextProfile: Profile) => {
    const parsed = ProfileSchema.safeParse(nextProfile);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[issue.path.join('.')] = issue.message;
      }
      setValidationErrors(errs);
      setSaveStatus('error');
      return;
    }
    setValidationErrors({});
    setSaveStatus('saving');
    await saveProfile(parsed.data);
    setSaveStatus('saved');
  }, []);

  const updateProfile = useCallback(
    (updater: (prev: Profile) => Profile) => {
      setProfile((prev) => {
        const next = updater(prev);
        if (!isInitialLoad.current) {
          setSaveStatus('unsaved');
          if (autosaveTimer.current) {
            window.clearTimeout(autosaveTimer.current);
          }
          autosaveTimer.current = window.setTimeout(() => {
            void persistProfile(next);
          }, 500);
        }
        return next;
      });
    },
    [persistProfile],
  );

  const updateSettingsState = async (updater: (prev: Settings) => Settings) => {
    const next = updater(settings);
    setSettings(next);
    setSaveStatus('saving');
    await saveSettings(next);
    setSaveStatus('saved');
  };

  const handleResumeUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const meta = await saveResume(file);
    setResumeMeta(meta);
    setStatusMessage(`Saved resume "${meta.name}" (${formatBytes(meta.size)}).`);
    e.target.value = '';
  };

  const handleResumeDelete = async () => {
    await deleteResume();
    setResumeMeta(null);
    setStatusMessage('Resume removed from local storage.');
  };

  const handleExportJson = () => {
    const bundle = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      profile,
      savedAnswers: answers,
      settings,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `job-autofill-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const raw = JSON.parse(text) as unknown;
      // Support both full ExportBundle and raw Profile JSON
      const bundleResult = ExportBundleSchema.safeParse(raw);
      if (bundleResult.success) {
        const savedP = await saveProfile(bundleResult.data.profile);
        setProfile(savedP);
        if (bundleResult.data.savedAnswers.length > 0) {
          const savedA = await saveSavedAnswers(bundleResult.data.savedAnswers);
          setAnswers(savedA);
        }
        if (bundleResult.data.settings) {
          const savedS = await saveSettings(bundleResult.data.settings);
          setSettings(savedS);
        }
        setSaveStatus('saved');
        setStatusMessage('Imported profile, saved answers, and settings.');
      } else {
        const migrated = migrateProfileData(raw);
        const profileResult = ProfileSchema.safeParse(migrated);
        if (!profileResult.success) {
          setStatusMessage(
            `Invalid JSON format: ${profileResult.error.issues[0]?.message ?? 'Validation failed'}`,
          );
          return;
        }
        const savedP = await saveProfile(profileResult.data);
        setProfile(savedP);
        setSaveStatus('saved');
        setStatusMessage('Imported profile JSON successfully.');
      }
    } catch {
      setStatusMessage('Failed to parse JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDeleteAll = async () => {
    await Promise.all([
      clearProfile(),
      clearSavedAnswers(),
      clearSettings(),
      deleteResume(),
    ]);
    setProfile(createEmptyProfile());
    setSettings(createDefaultSettings());
    setAnswers([]);
    setResumeMeta(null);
    setConfirmDeleteAll(false);
    setSaveStatus('saved');
    setStatusMessage('All local data has been deleted.');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading profile...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Job Autofill — Profile & Settings
            </h1>
            <p className="text-xs text-slate-500">
              100% local on your device. Zero network requests.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                saveStatus === 'saved'
                  ? 'bg-emerald-50 text-emerald-700'
                  : saveStatus === 'unsaved'
                    ? 'bg-amber-50 text-amber-700'
                    : saveStatus === 'saving'
                      ? 'bg-blue-50 text-blue-700'
                      : 'bg-red-50 text-red-700'
              }`}
            >
              {saveStatus === 'saved' && 'All changes saved'}
              {saveStatus === 'unsaved' && 'Unsaved changes...'}
              {saveStatus === 'saving' && 'Saving...'}
              {saveStatus === 'error' && 'Fix validation errors'}
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void persistProfile(profile)}
            >
              Save now
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-6 grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6">
        <nav aria-label="Profile sections" className="space-y-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <main className="space-y-4">
          {statusMessage && (
            <div className="rounded-md bg-blue-50 border border-blue-200 px-4 py-2.5 text-sm text-blue-800 flex items-center justify-between">
              <span>{statusMessage}</span>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                className="text-xs underline ml-4 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'personal' && (
            <SectionCard
              title="Personal Information"
              description="Used for contact and address fields across job applications."
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="First Name" htmlFor="firstName">
                  <TextInput
                    id="firstName"
                    value={profile.personal.firstName}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: { ...p.personal, firstName: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Last Name" htmlFor="lastName">
                  <TextInput
                    id="lastName"
                    value={profile.personal.lastName}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: { ...p.personal, lastName: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField
                  label="Full Name"
                  htmlFor="fullName"
                  hint="Auto-derived from First + Last if left blank."
                >
                  <TextInput
                    id="fullName"
                    value={profile.personal.fullName}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: { ...p.personal, fullName: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField
                  label="Email"
                  htmlFor="email"
                  error={validationErrors['personal.email']}
                >
                  <TextInput
                    id="email"
                    type="email"
                    hasError={Boolean(validationErrors['personal.email'])}
                    value={profile.personal.email}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: { ...p.personal, email: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Phone Country Code" htmlFor="phoneCountryCode">
                  <TextInput
                    id="phoneCountryCode"
                    placeholder="+1 or +91"
                    value={profile.personal.phoneCountryCode}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: {
                          ...p.personal,
                          phoneCountryCode: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Phone Number" htmlFor="phone">
                  <TextInput
                    id="phone"
                    type="tel"
                    value={profile.personal.phone}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: { ...p.personal, phone: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Address Line 1" htmlFor="addressLine1">
                  <TextInput
                    id="addressLine1"
                    value={profile.personal.addressLine1}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: {
                          ...p.personal,
                          addressLine1: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Address Line 2" htmlFor="addressLine2">
                  <TextInput
                    id="addressLine2"
                    value={profile.personal.addressLine2}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: {
                          ...p.personal,
                          addressLine2: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField label="City" htmlFor="city">
                  <TextInput
                    id="city"
                    value={profile.personal.city}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: { ...p.personal, city: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="State / Province" htmlFor="state">
                  <TextInput
                    id="state"
                    value={profile.personal.state}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: { ...p.personal, state: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Country" htmlFor="country">
                  <TextInput
                    id="country"
                    value={profile.personal.country}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: { ...p.personal, country: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Postal / ZIP Code" htmlFor="postalCode">
                  <TextInput
                    id="postalCode"
                    value={profile.personal.postalCode}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: { ...p.personal, postalCode: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField
                  label="Date of Birth (optional)"
                  htmlFor="dateOfBirth"
                  hint="Format: YYYY-MM-DD"
                >
                  <TextInput
                    id="dateOfBirth"
                    type="date"
                    value={profile.personal.dateOfBirth}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        personal: {
                          ...p.personal,
                          dateOfBirth: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
              </div>
            </SectionCard>
          )}

          {activeTab === 'links' && (
            <SectionCard
              title="Links, Summary & Cover Letter"
              description="Profile URLs and default text for summary or cover letter fields."
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="LinkedIn URL" htmlFor="linkedin">
                  <TextInput
                    id="linkedin"
                    type="url"
                    placeholder="https://linkedin.com/in/..."
                    value={profile.links.linkedin}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        links: { ...p.links, linkedin: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="GitHub URL" htmlFor="github">
                  <TextInput
                    id="github"
                    type="url"
                    placeholder="https://github.com/..."
                    value={profile.links.github}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        links: { ...p.links, github: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Portfolio URL" htmlFor="portfolio">
                  <TextInput
                    id="portfolio"
                    type="url"
                    value={profile.links.portfolio}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        links: { ...p.links, portfolio: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Personal Website" htmlFor="website">
                  <TextInput
                    id="website"
                    type="url"
                    value={profile.links.website}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        links: { ...p.links, website: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Twitter / X" htmlFor="twitter">
                  <TextInput
                    id="twitter"
                    type="url"
                    value={profile.links.twitter}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        links: { ...p.links, twitter: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Other Link" htmlFor="otherLink">
                  <TextInput
                    id="otherLink"
                    type="url"
                    value={profile.links.other}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        links: { ...p.links, other: e.target.value },
                      }))
                    }
                  />
                </FormField>
              </div>
              <FormField label="Professional Summary" htmlFor="summary">
                <TextArea
                  id="summary"
                  rows={4}
                  value={profile.summary}
                  onChange={(e) =>
                    updateProfile((p) => ({ ...p, summary: e.target.value }))
                  }
                />
              </FormField>
              <FormField label="Default Cover Letter" htmlFor="coverLetter">
                <TextArea
                  id="coverLetter"
                  rows={6}
                  value={profile.coverLetter}
                  onChange={(e) =>
                    updateProfile((p) => ({
                      ...p,
                      coverLetter: e.target.value,
                    }))
                  }
                />
              </FormField>
            </SectionCard>
          )}

          {activeTab === 'experience' && (
            <SectionCard
              title="Work Experience"
              description="The first entry is used to fill current/most recent role fields."
            >
              <div className="space-y-4">
                {profile.experience.map((exp, idx) => (
                  <div
                    key={exp.id}
                    className="border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600 uppercase">
                        Experience #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          disabled={idx === 0}
                          onClick={() =>
                            updateProfile((p) => {
                              const arr = [...p.experience];
                              const prev = arr[idx - 1];
                              const curr = arr[idx];
                              if (prev && curr) {
                                arr[idx - 1] = curr;
                                arr[idx] = prev;
                              }
                              return { ...p, experience: arr };
                            })
                          }
                        >
                          Up
                        </Button>
                        <Button
                          size="sm"
                          disabled={idx === profile.experience.length - 1}
                          onClick={() =>
                            updateProfile((p) => {
                              const arr = [...p.experience];
                              const curr = arr[idx];
                              const next = arr[idx + 1];
                              if (curr && next) {
                                arr[idx] = next;
                                arr[idx + 1] = curr;
                              }
                              return { ...p, experience: arr };
                            })
                          }
                        >
                          Down
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            updateProfile((p) => ({
                              ...p,
                              experience: p.experience.filter(
                                (item) => item.id !== exp.id,
                              ),
                            }))
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <FormField label="Company">
                        <TextInput
                          value={exp.company}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              experience: p.experience.map((item) =>
                                item.id === exp.id
                                  ? { ...item, company: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="Job Title">
                        <TextInput
                          value={exp.title}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              experience: p.experience.map((item) =>
                                item.id === exp.id
                                  ? { ...item, title: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="Location">
                        <TextInput
                          value={exp.location}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              experience: p.experience.map((item) =>
                                item.id === exp.id
                                  ? { ...item, location: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <div className="flex items-end pb-2">
                        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={exp.current}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                experience: p.experience.map((item) =>
                                  item.id === exp.id
                                    ? { ...item, current: e.target.checked }
                                    : item,
                                ),
                              }))
                            }
                          />
                          Currently working here
                        </label>
                      </div>
                      <FormField label="Start Date (YYYY-MM)">
                        <TextInput
                          type="month"
                          value={exp.startDate}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              experience: p.experience.map((item) =>
                                item.id === exp.id
                                  ? { ...item, startDate: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="End Date (YYYY-MM)">
                        <TextInput
                          type="month"
                          disabled={exp.current}
                          value={exp.current ? '' : exp.endDate}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              experience: p.experience.map((item) =>
                                item.id === exp.id
                                  ? { ...item, endDate: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                    </div>
                    <FormField label="Description">
                      <TextArea
                        rows={3}
                        value={exp.description}
                        onChange={(e) =>
                          updateProfile((p) => ({
                            ...p,
                            experience: p.experience.map((item) =>
                              item.id === exp.id
                                ? { ...item, description: e.target.value }
                                : item,
                            ),
                          }))
                        }
                      />
                    </FormField>
                  </div>
                ))}
                <Button
                  variant="primary"
                  onClick={() =>
                    updateProfile((p) => ({
                      ...p,
                      experience: [
                        ...p.experience,
                        {
                          id: crypto.randomUUID(),
                          company: '',
                          title: '',
                          location: '',
                          startDate: '',
                          endDate: '',
                          current: false,
                          description: '',
                        },
                      ],
                    }))
                  }
                >
                  + Add Experience
                </Button>
              </div>
            </SectionCard>
          )}

          {activeTab === 'education' && (
            <SectionCard
              title="Education"
              description="The first entry is used to fill primary education fields."
            >
              <div className="space-y-4">
                {profile.education.map((edu, idx) => (
                  <div
                    key={edu.id}
                    className="border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600 uppercase">
                        Education #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          disabled={idx === 0}
                          onClick={() =>
                            updateProfile((p) => {
                              const arr = [...p.education];
                              const prev = arr[idx - 1];
                              const curr = arr[idx];
                              if (prev && curr) {
                                arr[idx - 1] = curr;
                                arr[idx] = prev;
                              }
                              return { ...p, education: arr };
                            })
                          }
                        >
                          Up
                        </Button>
                        <Button
                          size="sm"
                          disabled={idx === profile.education.length - 1}
                          onClick={() =>
                            updateProfile((p) => {
                              const arr = [...p.education];
                              const curr = arr[idx];
                              const next = arr[idx + 1];
                              if (curr && next) {
                                arr[idx] = next;
                                arr[idx + 1] = curr;
                              }
                              return { ...p, education: arr };
                            })
                          }
                        >
                          Down
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            updateProfile((p) => ({
                              ...p,
                              education: p.education.filter(
                                (item) => item.id !== edu.id,
                              ),
                            }))
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <FormField label="School / University">
                        <TextInput
                          value={edu.school}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              education: p.education.map((item) =>
                                item.id === edu.id
                                  ? { ...item, school: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="Degree">
                        <TextInput
                          placeholder="e.g. B.Tech, B.S., M.S."
                          value={edu.degree}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              education: p.education.map((item) =>
                                item.id === edu.id
                                  ? { ...item, degree: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="Field of Study / Major">
                        <TextInput
                          value={edu.fieldOfStudy}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              education: p.education.map((item) =>
                                item.id === edu.id
                                  ? { ...item, fieldOfStudy: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="Grade / GPA">
                        <TextInput
                          value={edu.grade}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              education: p.education.map((item) =>
                                item.id === edu.id
                                  ? { ...item, grade: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="Start Date (YYYY-MM)">
                        <TextInput
                          type="month"
                          value={edu.startDate}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              education: p.education.map((item) =>
                                item.id === edu.id
                                  ? { ...item, startDate: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="End / Graduation Date (YYYY-MM)">
                        <TextInput
                          type="month"
                          value={edu.endDate}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              education: p.education.map((item) =>
                                item.id === edu.id
                                  ? { ...item, endDate: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                    </div>
                  </div>
                ))}
                <Button
                  variant="primary"
                  onClick={() =>
                    updateProfile((p) => ({
                      ...p,
                      education: [
                        ...p.education,
                        {
                          id: crypto.randomUUID(),
                          school: '',
                          degree: '',
                          fieldOfStudy: '',
                          startDate: '',
                          endDate: '',
                          grade: '',
                        },
                      ],
                    }))
                  }
                >
                  + Add Education
                </Button>
              </div>
            </SectionCard>
          )}

          {activeTab === 'projects' && (
            <SectionCard
              title="Projects"
              description='Used to fill "Tell us about a project", project name, tech stack, and project URL fields (uses the first entry).'
            >
              <div className="space-y-4">
                {profile.projects.map((proj, idx) => (
                  <div
                    key={proj.id}
                    className="border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600 uppercase">
                        Project #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          disabled={idx === 0}
                          onClick={() =>
                            updateProfile((p) => {
                              const arr = [...p.projects];
                              const prev = arr[idx - 1];
                              const curr = arr[idx];
                              if (prev && curr) {
                                arr[idx - 1] = curr;
                                arr[idx] = prev;
                              }
                              return { ...p, projects: arr };
                            })
                          }
                        >
                          Up
                        </Button>
                        <Button
                          size="sm"
                          disabled={idx === profile.projects.length - 1}
                          onClick={() =>
                            updateProfile((p) => {
                              const arr = [...p.projects];
                              const curr = arr[idx];
                              const next = arr[idx + 1];
                              if (curr && next) {
                                arr[idx] = next;
                                arr[idx + 1] = curr;
                              }
                              return { ...p, projects: arr };
                            })
                          }
                        >
                          Down
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            updateProfile((p) => ({
                              ...p,
                              projects: p.projects.filter(
                                (item) => item.id !== proj.id,
                              ),
                            }))
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <FormField label="Project Name">
                        <TextInput
                          value={proj.name}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              projects: p.projects.map((item) =>
                                item.id === proj.id
                                  ? { ...item, name: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="Your Role">
                        <TextInput
                          placeholder="e.g. Lead Developer"
                          value={proj.role}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              projects: p.projects.map((item) =>
                                item.id === proj.id
                                  ? { ...item, role: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="Tech Stack">
                        <TextInput
                          placeholder="e.g. TypeScript, React, PostgreSQL"
                          value={proj.techStack}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              projects: p.projects.map((item) =>
                                item.id === proj.id
                                  ? { ...item, techStack: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="Project URL / Demo Link">
                        <TextInput
                          type="url"
                          placeholder="https://github.com/..."
                          value={proj.url}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              projects: p.projects.map((item) =>
                                item.id === proj.id
                                  ? { ...item, url: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </FormField>
                    </div>
                    <FormField
                      label="Project Description (Tell us about a project)"
                      hint="Used for 'Tell us about a project you built' or 'Project description' fields."
                    >
                      <TextArea
                        rows={4}
                        value={proj.description}
                        onChange={(e) =>
                          updateProfile((p) => ({
                            ...p,
                            projects: p.projects.map((item) =>
                              item.id === proj.id
                                ? { ...item, description: e.target.value }
                                : item,
                            ),
                          }))
                        }
                      />
                    </FormField>
                  </div>
                ))}
                <Button
                  variant="primary"
                  onClick={() =>
                    updateProfile((p) => ({
                      ...p,
                      projects: [
                        ...p.projects,
                        {
                          id: crypto.randomUUID(),
                          name: '',
                          role: '',
                          techStack: '',
                          url: '',
                          description: '',
                        },
                      ],
                    }))
                  }
                >
                  + Add Project
                </Button>
              </div>
            </SectionCard>
          )}

          {activeTab === 'skills' && (
            <SectionCard
              title="Skills & Languages"
              description="Comma-separated lists used to fill skills and language questions."
            >
              <FormField
                label="Skills (comma-separated)"
                htmlFor="skills"
                hint="Example: TypeScript, React, Node.js, PostgreSQL"
              >
                <TextArea
                  id="skills"
                  rows={3}
                  value={profile.skills.join(', ')}
                  onChange={(e) =>
                    updateProfile((p) => ({
                      ...p,
                      skills: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                />
              </FormField>
              <FormField
                label="Languages (comma-separated)"
                htmlFor="languages"
                hint="Example: English, Hindi"
              >
                <TextInput
                  id="languages"
                  value={profile.languages.join(', ')}
                  onChange={(e) =>
                    updateProfile((p) => ({
                      ...p,
                      languages: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                />
              </FormField>
            </SectionCard>
          )}

          {activeTab === 'preferences' && (
            <SectionCard
              title="Job Preferences"
              description="Used for compensation, notice period, work authorization, and screening questions."
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Current Salary / CTC" htmlFor="currentSalary">
                  <TextInput
                    id="currentSalary"
                    value={profile.preferences.currentSalary}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        preferences: {
                          ...p.preferences,
                          currentSalary: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField
                  label="Expected Salary / ECTC"
                  htmlFor="expectedSalary"
                >
                  <TextInput
                    id="expectedSalary"
                    value={profile.preferences.expectedSalary}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        preferences: {
                          ...p.preferences,
                          expectedSalary: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Currency" htmlFor="currency">
                  <TextInput
                    id="currency"
                    placeholder="USD, INR, EUR..."
                    value={profile.preferences.currency}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        preferences: {
                          ...p.preferences,
                          currency: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField
                  label="Notice Period (days or text)"
                  htmlFor="noticePeriod"
                >
                  <TextInput
                    id="noticePeriod"
                    placeholder="e.g. 30"
                    value={profile.preferences.noticePeriod}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        preferences: {
                          ...p.preferences,
                          noticePeriod: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField
                  label="Total Years of Experience"
                  htmlFor="totalYears"
                >
                  <TextInput
                    id="totalYears"
                    value={profile.preferences.totalYearsExperience}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        preferences: {
                          ...p.preferences,
                          totalYearsExperience: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField
                  label="Relevant Years of Experience"
                  htmlFor="relevantYears"
                >
                  <TextInput
                    id="relevantYears"
                    value={profile.preferences.relevantYearsExperience}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        preferences: {
                          ...p.preferences,
                          relevantYearsExperience: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField
                  label="Work Authorization"
                  htmlFor="workAuth"
                  hint="e.g. Yes, Authorized to work, Citizen"
                >
                  <TextInput
                    id="workAuth"
                    value={profile.preferences.workAuthorization}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        preferences: {
                          ...p.preferences,
                          workAuthorization: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Preferred Work Mode" htmlFor="workMode">
                  <SelectInput
                    id="workMode"
                    value={profile.preferences.preferredWorkMode}
                    options={[
                      { value: '', label: 'Select...' },
                      { value: 'remote', label: 'Remote' },
                      { value: 'hybrid', label: 'Hybrid' },
                      { value: 'onsite', label: 'On-site' },
                    ]}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        preferences: {
                          ...p.preferences,
                          preferredWorkMode: e.target.value as
                            | 'remote'
                            | 'hybrid'
                            | 'onsite'
                            | '',
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Earliest Start Date" htmlFor="earliestStart">
                  <TextInput
                    id="earliestStart"
                    type="date"
                    value={profile.preferences.earliestStartDate}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        preferences: {
                          ...p.preferences,
                          earliestStartDate: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField
                  label="How did you hear about us?"
                  htmlFor="howDidYouHear"
                >
                  <TextInput
                    id="howDidYouHear"
                    value={profile.preferences.howDidYouHear}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        preferences: {
                          ...p.preferences,
                          howDidYouHear: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <Toggle
                  id="requiresSponsorship"
                  label="Requires Visa Sponsorship"
                  checked={profile.preferences.requiresSponsorship}
                  onChange={(checked) =>
                    updateProfile((p) => ({
                      ...p,
                      preferences: {
                        ...p.preferences,
                        requiresSponsorship: checked,
                      },
                    }))
                  }
                />
                <Toggle
                  id="willingToRelocate"
                  label="Willing to Relocate"
                  checked={profile.preferences.willingToRelocate}
                  onChange={(checked) =>
                    updateProfile((p) => ({
                      ...p,
                      preferences: {
                        ...p.preferences,
                        willingToRelocate: checked,
                      },
                    }))
                  }
                />
              </div>
            </SectionCard>
          )}

          {activeTab === 'demographic' && (
            <SectionCard
              title="Demographic & Consent Defaults"
              description='All demographic fields default to "Decline to answer". Consent checkboxes are only ticked if you explicitly enable them.'
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Gender" htmlFor="gender">
                  <TextInput
                    id="gender"
                    value={profile.demographic.gender}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        demographic: {
                          ...p.demographic,
                          gender: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Ethnicity / Race" htmlFor="ethnicity">
                  <TextInput
                    id="ethnicity"
                    value={profile.demographic.ethnicity}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        demographic: {
                          ...p.demographic,
                          ethnicity: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Veteran Status" htmlFor="veteranStatus">
                  <TextInput
                    id="veteranStatus"
                    value={profile.demographic.veteranStatus}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        demographic: {
                          ...p.demographic,
                          veteranStatus: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
                <FormField label="Disability Status" htmlFor="disabilityStatus">
                  <TextInput
                    id="disabilityStatus"
                    value={profile.demographic.disabilityStatus}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        demographic: {
                          ...p.demographic,
                          disabilityStatus: e.target.value,
                        },
                      }))
                    }
                  />
                </FormField>
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <Toggle
                  id="agreeToTerms"
                  label="Auto-tick Terms & Conditions checkboxes"
                  description="Off by default. Only enable if you want terms checkboxes checked automatically."
                  checked={profile.consent.agreeToTerms}
                  onChange={(checked) =>
                    updateProfile((p) => ({
                      ...p,
                      consent: { ...p.consent, agreeToTerms: checked },
                    }))
                  }
                />
                <Toggle
                  id="agreeToPrivacy"
                  label="Auto-tick Privacy Policy checkboxes"
                  description="Off by default. Marketing/newsletter opt-ins are never ticked."
                  checked={profile.consent.agreeToPrivacy}
                  onChange={(checked) =>
                    updateProfile((p) => ({
                      ...p,
                      consent: { ...p.consent, agreeToPrivacy: checked },
                    }))
                  }
                />
              </div>
            </SectionCard>
          )}

          {activeTab === 'resume' && (
            <SectionCard
              title="Resume File"
              description="Stored locally in IndexedDB on this browser. Never uploaded anywhere except when you trigger autofill on a job form."
            >
              {resumeMeta ? (
                <div className="flex items-center justify-between p-4 rounded-md border border-slate-200 bg-slate-50">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {resumeMeta.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatBytes(resumeMeta.size)} • Updated{' '}
                      {new Date(resumeMeta.updatedAt).toLocaleString()}
                    </p>
                  </div>
                  <Button variant="danger" size="sm" onClick={handleResumeDelete}>
                    Delete
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No resume stored yet.
                </p>
              )}
              <div>
                <label className="inline-flex items-center px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 cursor-pointer">
                  <span>{resumeMeta ? 'Replace Resume' : 'Upload Resume'}</span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.rtf"
                    className="sr-only"
                    onChange={(e) => void handleResumeUpload(e)}
                  />
                </label>
              </div>
            </SectionCard>
          )}

          {activeTab === 'answers' && (
            <SectionCard
              title="Saved Answers"
              description="Custom answers matched before built-in rules. Patterns are normalized lowercase question text."
            >
              <div className="space-y-3 border-b border-slate-100 pb-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Question Pattern">
                    <TextInput
                      placeholder="e.g. why do you want to work here"
                      value={newPattern}
                      onChange={(e) => setNewPattern(e.target.value)}
                    />
                  </FormField>
                  <FormField label="Answer">
                    <TextInput
                      placeholder="Your saved answer"
                      value={newAnswer}
                      onChange={(e) => setNewAnswer(e.target.value)}
                    />
                  </FormField>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!newPattern.trim() || !newAnswer.trim()}
                    onClick={async () => {
                      const updated = await upsertSavedAnswer(
                        newPattern.toLowerCase().trim(),
                        newAnswer.trim(),
                      );
                      setAnswers(updated);
                      setNewPattern('');
                      setNewAnswer('');
                    }}
                  >
                    + Add Saved Answer
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(answers, null, 2)], {
                        type: 'application/json',
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'job-autofill-saved-answers.json';
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    Export Answers
                  </Button>
                  <label className="inline-flex items-center px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer">
                    <span>Import Answers</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const parsed = JSON.parse(await file.text()) as unknown;
                          if (Array.isArray(parsed)) {
                            const saved = await saveSavedAnswers(
                              parsed as SavedAnswer[],
                            );
                            setAnswers(saved);
                            setStatusMessage(
                              `Imported ${saved.length} saved answers.`,
                            );
                          }
                        } catch {
                          setStatusMessage('Invalid saved answers JSON.');
                        } finally {
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {answers.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No saved answers yet. You can add them here or save them from
                  the floating panel while filling a form.
                </p>
              ) : (
                <div className="space-y-2">
                  {answers.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-md border border-slate-200 bg-slate-50/50 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-slate-700 bg-slate-200/70 px-2 py-0.5 rounded">
                          {item.questionPattern}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400">
                            Used {item.timesUsed}×
                          </span>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={async () => {
                              const updated = await deleteSavedAnswer(item.id);
                              setAnswers(updated);
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                      <TextArea
                        rows={2}
                        value={item.answer}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAnswers((prev) =>
                            prev.map((a) =>
                              a.id === item.id ? { ...a, answer: val } : a,
                            ),
                          );
                        }}
                        onBlur={async (e) => {
                          const updated = await upsertSavedAnswer(
                            item.questionPattern,
                            e.target.value,
                            item.id,
                          );
                          setAnswers(updated);
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          )}

          {activeTab === 'templates' && (
            <SectionCard
              title="Smart Answer Templates (No AI)"
              description="Drafts for open-ended questions built locally from your profile + placeholders. Filled as yellow (REVIEW THIS) so you always review before submitting."
            >
              <div className="rounded-md bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  Placeholder Cheat Sheet
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TEMPLATE_PLACEHOLDERS.map((ph) => (
                    <span
                      key={ph.token}
                      title={ph.description}
                      className="text-[11px] font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-700"
                    >
                      {ph.token}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    updateProfile((p) => ({
                      ...p,
                      answerTemplates: [
                        ...(p.answerTemplates ?? []),
                        {
                          id: crypto.randomUUID(),
                          title: 'New Template',
                          triggers: ['custom question'],
                          body: 'Hello, I am {fullName}.',
                          enabled: true,
                        },
                      ],
                    }))
                  }
                >
                  + Add Template
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    updateProfile((p) => ({
                      ...p,
                      answerTemplates: DEFAULT_ANSWER_TEMPLATES,
                    }))
                  }
                >
                  Reset to Defaults
                </Button>
              </div>

              <div className="space-y-4">
                {(profile.answerTemplates ?? []).map((tpl) => {
                  const preview = resolveTemplateBody(tpl.body, profile, {
                    company: 'Acme Corp',
                    role: 'Software Engineer',
                    confidence: 1,
                  });
                  return (
                    <div
                      key={tpl.id}
                      className="border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50/50"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="checkbox"
                            checked={tpl.enabled}
                            aria-label={`Enable ${tpl.title}`}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                answerTemplates: (p.answerTemplates ?? []).map((t) =>
                                  t.id === tpl.id
                                    ? { ...t, enabled: e.target.checked }
                                    : t,
                                ),
                              }))
                            }
                          />
                          <TextInput
                            value={tpl.title}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                answerTemplates: (p.answerTemplates ?? []).map((t) =>
                                  t.id === tpl.id
                                    ? { ...t, title: e.target.value }
                                    : t,
                                ),
                              }))
                            }
                          />
                        </div>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            updateProfile((p) => ({
                              ...p,
                              answerTemplates: (p.answerTemplates ?? []).filter(
                                (t) => t.id !== tpl.id,
                              ),
                            }))
                          }
                        >
                          Delete
                        </Button>
                      </div>

                      <FormField label="Trigger Phrases (comma-separated)">
                        <TextInput
                          value={tpl.triggers.join(', ')}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              answerTemplates: (p.answerTemplates ?? []).map((t) =>
                                t.id === tpl.id
                                  ? {
                                      ...t,
                                      triggers: e.target.value
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean),
                                    }
                                  : t,
                              ),
                            }))
                          }
                        />
                      </FormField>

                      <FormField
                        label={`Template Body (${tpl.body.length} chars)`}
                      >
                        <TextArea
                          rows={3}
                          value={tpl.body}
                          onChange={(e) =>
                            updateProfile((p) => ({
                              ...p,
                              answerTemplates: (p.answerTemplates ?? []).map((t) =>
                                t.id === tpl.id
                                  ? { ...t, body: e.target.value }
                                  : t,
                              ),
                            }))
                          }
                        />
                      </FormField>

                      <div className="rounded bg-white border border-slate-200 p-2.5 text-xs text-slate-700 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                          <span>Live Preview (sample job: Software Engineer @ Acme Corp)</span>
                          <span>{preview.length} chars</span>
                        </div>
                        <p className="whitespace-pre-wrap">{preview}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </SectionCard>
          )}

          {activeTab === 'settings' && (
            <SectionCard
              title="Extension Settings"
              description="Control how Job Autofill behaves on application pages."
            >
              <div className="divide-y divide-slate-100">
                <Toggle
                  id="overwriteExisting"
                  label="Overwrite existing values"
                  description="Off by default. When off, fields that already have a value are skipped."
                  checked={settings.overwriteExisting}
                  onChange={(checked) =>
                    void updateSettingsState((s) => ({
                      ...s,
                      overwriteExisting: checked,
                    }))
                  }
                />
                <Toggle
                  id="showPanel"
                  label="Show floating review panel"
                  description="Displays the draggable review panel on the job page after clicking Start."
                  checked={settings.showPanel}
                  onChange={(checked) =>
                    void updateSettingsState((s) => ({
                      ...s,
                      showPanel: checked,
                    }))
                  }
                />
                <Toggle
                  id="highlightFields"
                  label="Highlight fields on page"
                  description="Adds green/yellow/red/gray outlines to scanned fields."
                  checked={settings.highlightFields}
                  onChange={(checked) =>
                    void updateSettingsState((s) => ({
                      ...s,
                      highlightFields: checked,
                    }))
                  }
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <FormField
                  label="High Confidence Threshold (0–1)"
                  htmlFor="highThresh"
                >
                  <TextInput
                    id="highThresh"
                    type="number"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.confidenceThresholds.high}
                    onChange={(e) => {
                      const val = Math.min(1, Math.max(0, Number(e.target.value)));
                      void updateSettingsState((s) => ({
                        ...s,
                        confidenceThresholds: {
                          ...s.confidenceThresholds,
                          high: val,
                        },
                      }));
                    }}
                  />
                </FormField>
                <FormField
                  label="Medium Confidence Threshold (0–1)"
                  htmlFor="medThresh"
                >
                  <TextInput
                    id="medThresh"
                    type="number"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.confidenceThresholds.medium}
                    onChange={(e) => {
                      const val = Math.min(1, Math.max(0, Number(e.target.value)));
                      void updateSettingsState((s) => ({
                        ...s,
                        confidenceThresholds: {
                          ...s.confidenceThresholds,
                          medium: val,
                        },
                      }));
                    }}
                  />
                </FormField>
              </div>
            </SectionCard>
          )}

          {activeTab === 'data' && (
            <SectionCard
              title="Import, Export & Reset"
              description="Back up your profile and saved answers as JSON, or wipe all local data."
            >
              <div className="flex flex-wrap gap-3">
                <Button variant="primary" onClick={handleExportJson}>
                  Export Data as JSON
                </Button>
                <label className="inline-flex items-center px-4 py-2 rounded-md border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer">
                  <span>Import JSON</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="sr-only"
                    onChange={(e) => void handleImportJson(e)}
                  />
                </label>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-2">
                <h3 className="text-sm font-semibold text-red-700">
                  Danger Zone
                </h3>
                {!confirmDeleteAll ? (
                  <Button
                    variant="danger"
                    onClick={() => setConfirmDeleteAll(true)}
                  >
                    Delete all my data
                  </Button>
                ) : (
                  <div className="p-3 rounded-md bg-red-50 border border-red-200 flex items-center justify-between gap-4">
                    <span className="text-sm text-red-800">
                      This will permanently delete your profile, saved answers,
                      settings, and resume from this browser.
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        onClick={() => setConfirmDeleteAll(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void handleDeleteAll()}
                      >
                        Confirm Delete
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </SectionCard>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
