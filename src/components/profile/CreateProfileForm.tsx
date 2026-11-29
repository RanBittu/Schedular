import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { AvatarPicker, defaultAvatar, persistAvatar, type AvatarDraft } from './AvatarPicker';
import { WorkspaceModePicker } from './WorkspaceModePicker';
import { PlannerModePicker } from '@/components/planner/PlannerModePicker';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { Button, Input } from '@/components/ui/Primitives';
import { SchedulerLogo } from '@/components/ui/SchedulerLogo';
import { defaultPlannerModes } from '@/services/workspaceModes';
import { useAccount } from '@/store/AccountContext';
import { plainText } from '@/utils/plainText';
import type { PlannerMode, UseCase } from '@/types/scheduler';

export interface NewProfile {
  name: string;
  grade: string;
  email?: string;
  plannerModes: PlannerMode[];
  useCase: UseCase;
  avatar: string | null;
}

const steps = ['Workspace', 'Profile', 'Planner options'];

export function CreateProfileForm({ initialName = '', onCreate, onCancel }: {
  initialName?: string;
  onCreate: (profile: NewProfile) => void;
  onCancel?: () => void;
}) {
  const account = useAccount();
  const isAdditionalProfile = Boolean(onCancel);
  const title = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initialName);
  const [grade, setGrade] = useState('');
  const [email, setEmail] = useState('');
  const [useCase, setUseCase] = useState<UseCase>('study');
  const [modes, setModes] = useState<PlannerMode[]>(() => defaultPlannerModes('study'));
  const [avatar, setAvatar] = useState<AvatarDraft>(defaultAvatar);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const cleanName = plainText(name);
  const cleanGrade = plainText(grade);
  const validProfile = Boolean(cleanName && (isAdditionalProfile || useCase !== 'study' || cleanGrade));

  useEffect(() => { title.current?.focus(); }, [step]);

  const submit = async () => {
    if (step < 2) { setStep(step + 1); return; }
    if (pending || !validProfile || !modes.length) return;
    setPending(true);
    setError('');
    try {
      onCreate({
        name: cleanName, grade: useCase === 'study' ? cleanGrade : '', useCase, plannerModes: modes,
        ...(isAdditionalProfile ? { email: plainText(email) } : {}),
        avatar: isAdditionalProfile ? null : await persistAvatar(avatar, account),
      });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save your profile.');
      setPending(false);
    }
  };

  return (
    <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      {!isAdditionalProfile && <a href="/" className="inline-flex items-center gap-1.5 text-sm font-bold"><SchedulerLogo size={26} /> Scheduler</a>}
      <div ref={title} tabIndex={-1}>
        <p className="text-xs font-bold uppercase tracking-widest text-text-muted">Step {step + 1} of {steps.length}</p>
        {!isAdditionalProfile && <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Create your profile</h1>}
      </div>
      <ol className="grid grid-cols-3 gap-2" aria-label="Profile setup progress">
        {steps.map((label, index) => <li key={label} aria-current={step === index ? 'step' : undefined}
          className={`flex items-center gap-1.5 border-t-4 pt-2 text-xs font-bold ${index <= step ? 'border-accent-primary' : 'border-border-subtle text-text-muted'}`}>
          {index < step && <Check size={12} />} {label}
        </li>)}
      </ol>
      <div key={step} className="profile-step space-y-4">
        {step === 0 && <WorkspaceModePicker value={useCase} onChange={(mode) => { setUseCase(mode); setModes(defaultPlannerModes(mode)); }} />}
        {step === 1 && <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-semibold">Display name<Input className="mt-1" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label>
            {useCase === 'study' && <label className="block text-sm font-semibold">Class or grade<Input className="mt-1" required={!isAdditionalProfile} maxLength={100} value={grade} onChange={(event) => setGrade(event.target.value)} /></label>}
            {isAdditionalProfile && <label className="block text-sm font-semibold">Email (optional)<Input className="mt-1" type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>}
          </div>
          {!isAdditionalProfile && <AvatarPicker value={avatar} onChange={setAvatar} initials={cleanName.slice(0, 2).toUpperCase() || 'SC'} background="#CCD5AE" />}
        </>}
        {step === 2 && <PlannerModePicker useCase={useCase} value={modes} onChange={setModes} />}
      </div>
      {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {step > 0 && <Button type="button" variant="outline" disabled={pending} onClick={() => { setError(''); setStep(step - 1); }}><ArrowLeft size={16} />Back</Button>}
        <Button type="submit" disabled={pending || (step === 1 && !validProfile) || (step === 2 && !modes.length)}>
          {pending ? 'Saving profile…' : step === 2 ? (isAdditionalProfile ? 'Create Profile' : 'Create workspace') : 'Continue'} <ArrowRight size={16} />
        </Button>
        {onCancel ? <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>Cancel</Button> : <SignOutButton />}
      </div>
    </form>
  );
}
