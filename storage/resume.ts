import { del, get, set } from 'idb-keyval';
import { type ResumeMeta, ResumeMetaSchema } from '../schemas/profile';

const RESUME_BLOB_KEY = 'job_autofill_resume_blob';
const RESUME_META_KEY = 'job_autofill_resume_meta';

export interface StoredResume {
  blob: Blob;
  meta: ResumeMeta;
}

export async function saveResume(file: File): Promise<ResumeMeta> {
  const meta: ResumeMeta = {
    name: file.name,
    type: file.type || 'application/pdf',
    size: file.size,
    updatedAt: new Date().toISOString(),
  };
  await set(RESUME_BLOB_KEY, file);
  await set(RESUME_META_KEY, meta);
  return meta;
}

export async function loadResumeMeta(): Promise<ResumeMeta | null> {
  const raw = await get(RESUME_META_KEY);
  if (!raw) return null;
  const parsed = ResumeMetaSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export async function loadResume(): Promise<StoredResume | null> {
  const [blob, metaRaw] = await Promise.all([
    get<Blob>(RESUME_BLOB_KEY),
    get(RESUME_META_KEY),
  ]);
  if (!blob || !metaRaw) return null;
  const parsed = ResumeMetaSchema.safeParse(metaRaw);
  if (!parsed.success) return null;
  return { blob, meta: parsed.data };
}

export async function deleteResume(): Promise<void> {
  await Promise.all([del(RESUME_BLOB_KEY), del(RESUME_META_KEY)]);
}
