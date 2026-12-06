import { pb, isPocketBaseConfigured, getCurrentCompanyId } from './pb';

export async function uploadPdfBlob(path: string, blob: Blob): Promise<{ ok: boolean; path?: string; error?: string }> {
  if (!isPocketBaseConfigured) return { ok: false, error: 'PocketBase non configuré' };
  try {
    const fileName = path.split('/').pop() || 'document.pdf';
    const fd = new FormData();
    fd.append('file', blob, fileName);
    fd.append('path', path);
    const cid = getCurrentCompanyId();
    if (cid) fd.append('companyId', cid);
    fd.append('createdAt', String(Date.now()));
    const rec = await pb.collection('documents').create(fd);
    const name = (rec as any)?.file;
    return { ok: true, path: name ? pb.files.getURL(rec, name) : path };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Upload impossible' };
  }
}

export async function createSignedDocumentUrl(path: string): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  try {
    const token = await pb.files.getToken();
    if (path.includes('/api/files/')) return `${path}?token=${token}`;
    return path;
  } catch {
    return path;
  }
}
