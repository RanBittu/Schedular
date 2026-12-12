import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Camera, Cat, Coffee, Flower2, Ghost, Leaf, Mountain, Orbit, Sprout, Sun, Bot } from 'lucide-react';
import { useAccount } from '@/store/AccountContext';
import { avatarBucket, isAvatarDataUrl, isRasterAvatar, ownAvatarPath, saveAvatarPhoto } from '@/services/avatars';
import { Button, Modal } from '@/components/ui/Primitives';
import { cn } from '@/utils/cn';

const illustrations = [
  { id: 'sage-bot', name: 'Sage bot', bg: '#CCD5AE', ink: '#3A422E', Icon: Bot },
  { id: 'sunny', name: 'Sunny', bg: '#FAEDCD', ink: '#785332', Icon: Sun },
  { id: 'clay-cat', name: 'Clay cat', bg: '#ECC7AE', ink: '#754334', Icon: Cat },
  { id: 'little-sprout', name: 'Little sprout', bg: '#E9EDC9', ink: '#4A5A3B', Icon: Sprout },
  { id: 'orbit', name: 'Orbit', bg: '#DAD8EA', ink: '#51476E', Icon: Orbit },
  { id: 'daybreak', name: 'Daybreak', bg: '#DBE3D2', ink: '#415646', Icon: Mountain },
  { id: 'wildflower', name: 'Wildflower', bg: '#EDD5D8', ink: '#783D56', Icon: Flower2 },
  { id: 'coffee', name: 'Coffee buddy', bg: '#E6CFAD', ink: '#684633', Icon: Coffee },
  { id: 'moss-ghost', name: 'Moss ghost', bg: '#CDD9C0', ink: '#41523A', Icon: Ghost },
  { id: 'autumn-leaf', name: 'Autumn leaf', bg: '#E8BA94', ink: '#743F27', Icon: Leaf },
];

export const defaultAvatar = illustrations[0].id;
export type AvatarDraft = string | Blob | null;

export async function persistAvatar(avatar: AvatarDraft, account?: ReturnType<typeof useAccount>) {
  return avatar instanceof Blob ? saveAvatarPhoto(avatar, account) : avatar;
}

export function ProfileAvatar({ avatar, initials, background, className }: {
  avatar?: AvatarDraft; initials: string; background: string; className?: string;
}) {
  const account = useAccount();
  const client = account?.client;
  const accountId = account?.session.user.id;
  const illustration = illustrations.find(({ id }) => id === avatar);
  const local = typeof avatar === 'string' && isAvatarDataUrl(avatar) ? avatar : undefined;
  const cloud = typeof avatar === 'string' && accountId ? ownAvatarPath(avatar, accountId) : undefined;
  const [failedSource, setFailedSource] = useState<string>();
  const [photo, setPhoto] = useState<{ source: Blob | string; url: string }>();
  const Icon = illustration?.Icon;

  useEffect(() => {
    if (!(avatar instanceof Blob) && (!client || !cloud)) return;
    let active = true;
    let url: string | undefined;
    const show = async (blob: Blob, source: Blob | string) => {
      if (!(await isRasterAvatar(blob, 1024 * 1024)) || !active) return;
      url = URL.createObjectURL(blob);
      setPhoto({ source, url });
    };
    if (avatar instanceof Blob) void show(avatar, avatar).catch(() => { /* Keep the initials visible. */ });
    else if (client && cloud && typeof avatar === 'string') void client.storage.from(avatarBucket).download(cloud).then(({ data }) => {
      if (data) return show(data, avatar);
    }).catch(() => { /* Keep the initials visible. */ });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [avatar, client, cloud]);

  const source = local ?? (photo?.source === avatar ? photo?.url : undefined);
  return <span aria-hidden="true" className={cn('profile-avatar', className)} style={{
    backgroundColor: illustration?.bg ?? background,
    color: illustration?.ink ?? '#2B2D26',
  }}>
    {source && source !== failedSource ? <img key={source} src={source} alt="" onError={() => setFailedSource(source)} /> : Icon ? <Icon strokeWidth={1.85} /> : initials}
  </span>;
}

const cropSize = 272;
const outputSize = 256;

export function AvatarPicker({ value, onChange, initials, background }: {
  value: AvatarDraft; onChange: (value: AvatarDraft) => void; initials: string; background: string;
}) {
  const [image, setImage] = useState<{ element: HTMLImageElement; url: string }>();
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const [error, setError] = useState('');
  const [preparing, setPreparing] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const previewUrl = useRef<string>();
  useEffect(() => () => { if (previewUrl.current) URL.revokeObjectURL(previewUrl.current); }, []);

  const closeCrop = () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = undefined;
    setImage(undefined);
  };

  const load = async (file?: File) => {
    if (!file) return;
    setError('');
    setPreparing(true);
    let url: string | undefined;
    try {
      if (!(await isRasterAvatar(file, 5 * 1024 * 1024))) {
        setError('Choose a valid PNG, JPG, or WebP photo up to 5 MB.');
        return;
      }
      url = URL.createObjectURL(file);
      previewUrl.current = url;
      const element = new Image();
      element.src = url;
      await element.decode();
      if (previewUrl.current !== url) return;
      if (!element.naturalWidth || !element.naturalHeight || element.naturalWidth * element.naturalHeight > 40_000_000) {
        throw new Error('Image dimensions are unsupported.');
      }
      setZoom(1);
      setPosition({ x: 50, y: 50 });
      setImage({ element, url });
    } catch {
      if (previewUrl.current === url) {
        closeCrop();
        setError('This image could not be opened. Try a different file.');
      }
    } finally {
      setPreparing(false);
    }
  };

  const box = image ? {
    size: Math.min(image.element.naturalWidth, image.element.naturalHeight) / zoom,
    width: image.element.naturalWidth,
    height: image.element.naturalHeight,
  } : undefined;
  const x = box ? (box.width - box.size) * position.x / 100 : 0;
  const y = box ? (box.height - box.size) * position.y / 100 : 0;
  const scale = box ? cropSize / box.size : 1;

  const applyCrop = () => {
    if (!image || !box) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = outputSize;
    const context = canvas.getContext('2d');
    if (!context) { setError('Could not prepare this image.'); closeCrop(); return; }
    context.fillStyle = '#FEFAE0';
    context.fillRect(0, 0, outputSize, outputSize);
    context.drawImage(image.element, x, y, box.size, box.size, 0, 0, outputSize, outputSize);
    setPreparing(true);
    const finish = (blob: Blob | null) => {
      if (blob) onChange(blob);
      else setError('Could not compress this image. Try a different file.');
      closeCrop();
      setPreparing(false);
    };
    canvas.toBlob((blob) => {
      if (blob?.type === 'image/webp') finish(blob);
      else canvas.toBlob(finish, 'image/jpeg', 0.85);
    }, 'image/webp', 0.86);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <ProfileAvatar avatar={value} initials={initials} background={background} className="size-16 text-xl" />
        <div>
          <p className="text-sm font-bold">Profile avatar</p>
          <p className="text-xs text-text-secondary">Pick an illustration or use a photo.</p>
        </div>
      </div>
      <div role="group" aria-label="Illustrated avatars" className="avatar-grid">
        {illustrations.map(({ id, name }, index) => <button type="button" key={id} aria-label={name} aria-pressed={value === id}
          style={{ animationDelay: `${index * 28}ms` }} onClick={() => { setError(''); onChange(id); }}>
          <ProfileAvatar avatar={id} initials={initials} background={background} className="size-full" />
        </button>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <input type="file" ref={photoInput} accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          void load(file);
        }} />
        <Button type="button" variant="outline" disabled={preparing} onClick={() => photoInput.current?.click()}><Camera size={16} />Upload Custom Photo</Button>
        <Button type="button" variant="ghost" aria-pressed={value === null} onClick={() => onChange(null)}>Use initials</Button>
      </div>
      {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
      {image && box && <Modal open onClose={closeCrop} closeDisabled={preparing} title="Crop your photo">
        <div className="space-y-4">
          <div className="mx-auto aspect-square w-full overflow-hidden rounded-full border border-border-subtle sm:w-[272px]" style={{ maxWidth: cropSize, position: 'relative' }}>
            <img alt="Avatar crop preview" src={image.url} className="absolute max-w-none"
              style={{
                width: `${box.width * scale / cropSize * 100}%`,
                height: `${box.height * scale / cropSize * 100}%`,
                left: `${-x * scale / cropSize * 100}%`,
                top: `${-y * scale / cropSize * 100}%`,
              } as CSSProperties} />
          </div>
          <label className="block text-sm font-semibold">Zoom <input className="block w-full accent-accent-primary" type="range" min="1" max="3" step=".05" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /></label>
          {(['x', 'y'] as const).map((axis) => <label key={axis} className="block text-sm font-semibold">{axis === 'x' ? 'Horizontal' : 'Vertical'} position
            <input className="block w-full accent-accent-primary" type="range" min="0" max="100" value={position[axis]}
              onChange={(event) => setPosition({ ...position, [axis]: Number(event.target.value) })} /></label>)}
          <Button type="button" disabled={preparing} onClick={applyCrop}>Use this crop</Button>
        </div>
      </Modal>}
    </div>
  );
}
