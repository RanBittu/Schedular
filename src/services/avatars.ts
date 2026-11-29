import type { Account } from '@/services/cloud';

export const avatarBucket = 'avatars';

export async function saveAvatarPhoto(blob: Blob, account?: Account): Promise<string> {
  if (!account) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not save this photo.'));
      reader.readAsDataURL(blob);
    });
  }
  const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${account.session.user.id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await account.client.storage.from(avatarBucket).upload(path, blob, { contentType: blob.type });
  if (error) throw new Error(error.message);
  return path;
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
