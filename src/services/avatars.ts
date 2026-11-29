import type { Account } from '@/services/cloud';

export const avatarBucket = 'avatars';

export function ownAvatarPath(avatar: string, userId: string) {
  const projectUrl = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/$/, '');
  const legacyPrefix = `${projectUrl}/storage/v1/object/public/${avatarBucket}/`;
  const path = projectUrl && avatar.startsWith(legacyPrefix) ? avatar.slice(legacyPrefix.length) : avatar;
  if (path.startsWith(`${userId}/`) && /^[\w.-]+\.(webp|jpe?g|png)$/i.test(path.slice(userId.length + 1))) return path;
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
