import { useEffect, useState, type FormEvent } from 'react';
import { Cloud, Save, Sparkles } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { useAccount } from '@/store/AccountContext';
import { cloudAiProviders, customEndpoint, defaultPreference, localAiKey, providers, saveCloudAiKey } from '@/services/ai';
import { Button, Card, Input, Select } from '@/components/ui/Primitives';
import { ApiKeyField } from '@/components/ui/ApiKeyField';
import { useGeminiKey } from '@/store/GeminiKeyContext';
import { StudentProfileModal } from '@/components/profile/StudentProfileModal';
import { DeleteAccountButton } from './DeleteAccountButton';
import { GeminiKeyEditor } from './GeminiKeyEditor';
import { PlannerModePicker } from '@/components/planner/PlannerModePicker';
import { SubjectManager } from './SubjectManager';
import { WorkspacePreferences } from './WorkspacePreferences';
import { DurationFields } from '@/components/focus/DurationFields';
import { focusDuration } from '@/services/focusTime';
import type { AiProvider, AiPreference, PlannerMode } from '@/types/scheduler';

function AiSettings() {
  const { db, updateSettings } = useScheduler();
  const account = useAccount();
  const client = account?.client;
  const gemini = useGeminiKey();
  const current = db.settings.ai ?? defaultPreference;
  const [draft, setDraft] = useState<AiPreference>(current);
  const [credentialDraft, setCredentialDraft] = useState<{ provider: AiProvider; value: string }>();
  const [configured, setConfigured] = useState<AiProvider[]>([]);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<{ message: string; error?: boolean }>();
  const { provider, model, endpoint } = draft;
  const browserGemini = provider === 'gemini';
  const keyDraft = credentialDraft?.provider === provider ? credentialDraft.value : undefined;
  const key = keyDraft ?? (browserGemini ? gemini.key : '');
  const hasKey = browserGemini ? Boolean(gemini.key)
    : client ? configured.includes(provider) : Boolean(localAiKey(db.settings, provider));
  const models: readonly string[] = providers[provider].models;

  useEffect(() => {
    setDraft({ provider: current.provider, model: current.model, endpoint: current.endpoint });
  }, [current.provider, current.model, current.endpoint]);

  useEffect(() => {
    if (!client || browserGemini) return;
    let active = true;
    void cloudAiProviders(client).then((result) => {
      if (active) setConfigured(result.providers);
    }).catch(() => { /* Save reports deployment errors directly. */ });
    return () => { active = false; };
  }, [browserGemini, client]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setNotice(undefined);
    try {
      const safeModel = model.trim();
      if (!/^[\w./:@+-]{1,160}$/.test(safeModel)) throw new Error('Enter a valid model ID.');
      const safeEndpoint = provider === 'custom' ? customEndpoint(endpoint) : undefined;
      const preference = { provider, model: safeModel, endpoint: safeEndpoint };
      if (keyDraft?.trim()) {
        if (browserGemini) {
          await gemini.save(keyDraft.trim());
          updateSettings({ ai: preference });
        } else if (client) {
          await saveCloudAiKey(client, provider, key.trim(), safeEndpoint);
          setConfigured((previous) => [...new Set([...previous, provider])]);
          updateSettings({ ai: preference });
        } else {
          updateSettings({
            ai: preference, aiKeys: { ...db.settings.aiKeys, [provider]: key.trim() },
            ...(provider === 'custom' ? { localAiEndpoint: safeEndpoint } : {}),
          });
        }
      } else {
        updateSettings({ ai: preference });
      }
      setCredentialDraft(undefined);
      setNotice({ message: 'AI settings saved.' });
    } catch (error) {
      setNotice({ message: error instanceof Error ? error.message : 'Unable to save the AI settings.', error: true });
    } finally {
      setPending(false);
    }
  };

  const remove = async () => {
    setPending(true);
    try {
      if (browserGemini) {
        await gemini.save('');
      } else if (client) {
        await saveCloudAiKey(client, provider, null);
        setConfigured((previous) => previous.filter((item) => item !== provider));
      } else {
        updateSettings({
          aiKeys: { ...db.settings.aiKeys, [provider]: '' },
        });
      }
      setCredentialDraft(undefined);
      setNotice({ message: 'API key removed.' });
    } catch (error) {
      setNotice({ message: error instanceof Error ? error.message : 'Unable to remove the API key.', error: true });
    } finally {
      setPending(false);
    }
  };

  return (
    <Card className="space-y-4 p-5">
      <form className="space-y-4" onSubmit={(event) => void save(event)}>
        <div className="flex items-center gap-2">
          <Sparkles className="text-accent-primary" size={19} />
          <h2 className="font-bold">Smart PDF Sync</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">AI provider
            <Select className="mt-1" disabled={pending} value={provider} onChange={(event) => {
              const next = event.target.value as AiProvider;
              setDraft({ provider: next, model: providers[next].models[0] ?? '', endpoint: next === current.provider ? current.endpoint : undefined });
              setCredentialDraft(undefined);
              setNotice(undefined);
            }}>
              {Object.entries(providers).map(([id, entry]) => <option key={id} value={id}>{entry.label}</option>)}
            </Select>
          </label>
          <label className="block text-sm font-semibold">Model ID
            <Input className="mt-1" list="scheduler-models" value={model} required maxLength={160} onChange={(event) => setDraft({ ...draft, model: event.target.value })} />
            <datalist id="scheduler-models">{models.map((item) => <option key={item} value={item} />)}</datalist>
          </label>
        </div>
        {provider === 'custom' && <label className="block text-sm font-semibold">API base URL
          <Input className="mt-1" value={endpoint ?? ''} required type="url" placeholder="https://api.example.com/v1" onChange={(event) => setDraft({ ...draft, endpoint: event.target.value })} />
        </label>}
        <ApiKeyField key={provider} value={key} onChange={(value) => setCredentialDraft({ provider, value })} disabled={pending}
          placeholder={!browserGemini && hasKey ? 'Enter a new value to replace the saved key' : 'Enter your provider API key'} />
        <p className="text-xs text-text-secondary">{browserGemini
          ? 'The Gemini key is saved in this browser. Gemini extraction sends the timetable directly to Google.'
          : client ? 'API keys are encrypted in your account. AI extraction sends the timetable to the selected provider.'
            : 'API keys are stored in this browser. AI extraction sends the timetable to the selected provider.'}</p>
        {notice && <p role={notice.error ? 'alert' : 'status'} className={notice.error ? 'text-sm text-danger-text' : 'text-sm text-success-text'}>{notice.message}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}><Save size={16} />Save AI settings</Button>
          {hasKey && <Button type="button" disabled={pending} variant="ghost" onClick={() => void remove()}>Remove API key</Button>}
        </div>
      </form>
      {!browserGemini && gemini.key && <GeminiKeyEditor disabled={pending} />}
    </Card>
  );
}

export function SettingsView({ onOpenPdfImport }: { onOpenPdfImport: () => void }) {
  const {
    activeStudent, db, updateStudentProfile, plannerModes, setPlannerModes, useCase, pdfEnabled,
    updateSettings, resetAllData, cloudStatus, retryCloudSync, importLocalData,
  } = useScheduler();
  const account = useAccount();
  const savedDuration = focusDuration(db.settings);
  const [duration, setDuration] = useState(savedDuration);
  const [target, setTarget] = useState(String(activeStudent.targetScore ?? 85));
  const [notice, setNotice] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [modeDraft, setModeDraft] = useState<PlannerMode[]>();
  const modes = modeDraft ?? plannerModes;
  useEffect(() => { setDuration(savedDuration); }, [savedDuration]);
  useEffect(() => { setModeDraft(undefined); }, [activeStudent.id]);
  useEffect(() => { setTarget(String(activeStudent.targetScore ?? 85)); }, [activeStudent.id, activeStudent.targetScore]);

  return (
    <div className="max-w-4xl space-y-5">
      <h1 className="text-3xl font-extrabold">Settings & Integrations</h1>
      <WorkspacePreferences key={activeStudent.id} />
      <SubjectManager key={`${activeStudent.id}:${useCase}`} />
      <Card className="space-y-4 p-5">
        <h2 className="font-bold">Planner & focus preferences</h2>
        <form className="space-y-3" onSubmit={(event) => {
          event.preventDefault();
          if (!modes.length || !duration) return;
          if (modeDraft) setPlannerModes(modes);
          setModeDraft(undefined);
          updateSettings({ pomodoroSeconds: duration, pomodoroMinutes: duration / 60 });
          if (useCase === 'study') updateStudentProfile(activeStudent.id, { targetScore: Number(target) });
          setNotice('Planner preferences saved.');
        }}>
          <PlannerModePicker useCase={useCase} value={modes} onChange={(next) => { setModeDraft(next); setNotice(''); }} />
          <div className="grid gap-3 sm:grid-cols-2">
            <DurationFields value={duration} onChange={setDuration} label="Default focus duration" />
            {useCase === 'study' && <label className="block text-sm font-semibold">Target test score (%)
              <Input className="mt-1" type="number" min={0} max={100} required value={target} onChange={(event) => setTarget(event.target.value)} />
            </label>}
          </div>
          <Button type="submit" disabled={!modes.length || !duration}>Save planner preferences</Button>
          {notice && <p role="status" className="text-sm text-success-text">{notice}</p>}
        </form>
        <Button variant="outline" onClick={() => setProfileOpen(true)}>Manage profile and planners</Button>
        {profileOpen && <StudentProfileModal open onClose={() => setProfileOpen(false)} onOpenPdfImport={onOpenPdfImport} />}
      </Card>
      {pdfEnabled && <AiSettings />}
      <Card className="space-y-3 p-5">
        <h2 className="flex items-center gap-2 font-bold"><Cloud size={18} className="text-accent-primary" />Account & sync</h2>
        {account ? (
          <>
            <p className="text-sm text-text-secondary">{account.session.user.email}</p>
            <p role="status" className="text-sm text-text-secondary">{cloudStatus}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={retryCloudSync}>Sync now</Button>
              {importLocalData && <Button variant="outline" onClick={importLocalData}>Import local planner</Button>}
              <SignOutButton />
            </div>
            <DeleteAccountButton />
          </>
        ) : (
          <>
            <p className="text-sm text-text-secondary">This workspace is saved in this browser. Cloud sign-in is available when Supabase is configured for this deployment.</p>
            <Button variant="danger" size="sm" onClick={() => {
              if (window.confirm('Delete this browser’s workspace and start over?')) resetAllData?.();
            }}>Reset local workspace</Button>
          </>
        )}
      </Card>
    </div>
  );
}
