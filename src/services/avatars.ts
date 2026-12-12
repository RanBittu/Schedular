import type { Account } from '@/services/cloud';

export const avatarBucket = 'avatars';
const allowedAvatarTypes = new Set(['image/webp', 'image/jpeg', 'image/png']);
const maxAvatarBytes = 1024 * 1024;


export async function isRasterAvatar(blob: Blob, maxBytes: number) {
  if (!allowedAvatarTypes.has(blob.type) || !blob.size || blob.size > maxBytes) return false;
  const bytes = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const matches = (signature: number[], offset = 0) => signature.every((byte, index) => bytes[offset + index] === byte);
  switch (blob.type) {
    case 'image/png': return matches([137, 80, 78, 71, 13, 10, 26, 10]);
    case 'image/jpeg': return matches([255, 216, 255]);
    case 'image/webp': return matches([82, 73, 70, 70]) && matches([87, 69, 66, 80], 8);
    default: return false;
  }
}

export function isAvatarDataUrl(value: string) {
  return value.length <= Math.ceil(maxAvatarBytes / 3) * 4 + 32
    && /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}

export function ownAvatarPath(avatar: string, userId: string) {
  const projectUrl = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/$/, '');
  const legacyPrefix = `${projectUrl}/storage/v1/object/public/${avatarBucket}/`;
  const path = projectUrl && avatar.startsWith(legacyPrefix) ? avatar.slice(legacyPrefix.length) : avatar;
  const filename = path.slice(userId.length + 1);
  if (path.startsWith(`${userId}/`) && !filename.includes('..') && /^[\w.-]+\.(webp|jpe?g|png)$/i.test(filename)) return path;
}

function avatarDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not save this photo.'));
    reader.readAsDataURL(blob);
  });
}

export async function saveAvatarPhoto(blob: Blob, account?: Account): Promise<string> {
  if (!(await isRasterAvatar(blob, maxAvatarBytes))) {
    throw new Error('Choose a PNG, JPG, or WebP photo up to 1 MB.');
  }
  if (account) {
    const extension = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
    const path = `${account.session.user.id}/avatar-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
    const bucket = account.client.storage.from(avatarBucket);
    const { error } = await bucket.upload(path, blob, { contentType: blob.type }).catch(() => ({ error: true }));
    if (!error) return path;
  }
  return avatarDataUrl(blob);
}

export async function removeAccountAvatars({ client, session }: Account) {
  const bucket = client.storage.from(avatarBucket);
  const folder = session.user.id;
  const { data: configuration, error: bucketError } = await bucket.list(folder, { limit: 100 });
  if (bucketError) {
    // Accounts can still be deleted from deployments that have not applied the avatar migration.
    if (bucketError.message.toLowerCase().includes('bucket not found')) return;
    throw new Error(bucketError.message);
  }
  let files = configuration;
  while (files.length) {
    const { error } = await bucket.remove(files.map(({ name }) => `${folder}/${name}`));
    if (error) throw new Error(error.message);
    const fresh = await bucket.list(folder, { limit: 100 });
    if (fresh.error) throw new Error(fresh.error.message);
    if (fresh.data.some(({ id }) => files.some((old) => old.id === id))) {
      throw new Error('Could not remove all uploaded profile photos. Try account deletion again.');
    }
    files = fresh.data;
  }
}
