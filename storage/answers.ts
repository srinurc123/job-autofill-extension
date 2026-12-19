import { browser } from 'wxt/browser';
import { z } from 'zod';
import { type SavedAnswer, SavedAnswerSchema } from '../schemas/profile';

const ANSWERS_KEY = 'job_autofill_saved_answers';
const AnswersArraySchema = z.array(SavedAnswerSchema);

export async function loadSavedAnswers(): Promise<SavedAnswer[]> {
  const result = await browser.storage.local.get(ANSWERS_KEY);
  const raw = result[ANSWERS_KEY];
  if (!raw) return [];
  const parsed = AnswersArraySchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

export async function saveSavedAnswers(
  answers: SavedAnswer[],
): Promise<SavedAnswer[]> {
  const validated = AnswersArraySchema.parse(answers);
  await browser.storage.local.set({ [ANSWERS_KEY]: validated });
  return validated;
}

export async function upsertSavedAnswer(
  questionPattern: string,
  answer: string,
  id?: string,
): Promise<SavedAnswer[]> {
  const existing = await loadSavedAnswers();
  const now = new Date().toISOString();
  const normalized = questionPattern.trim();
  const index = existing.findIndex(
    (item) => (id && item.id === id) || item.questionPattern === normalized,
  );

  const current = index >= 0 ? existing[index] : undefined;
  if (current) {
    existing[index] = {
      ...current,
      questionPattern: normalized,
      answer,
      updatedAt: now,
    };
  } else {
    existing.unshift({
      id: id ?? crypto.randomUUID(),
      questionPattern: normalized,
      answer,
      timesUsed: 0,
      updatedAt: now,
    });
  }
  return saveSavedAnswers(existing);
}

export async function incrementAnswerUsage(id: string): Promise<void> {
  const existing = await loadSavedAnswers();
  const index = existing.findIndex((item) => item.id === id);
  const current = index >= 0 ? existing[index] : undefined;
  if (current) {
    existing[index] = {
      ...current,
      timesUsed: current.timesUsed + 1,
      updatedAt: new Date().toISOString(),
    };
    await saveSavedAnswers(existing);
  }
}

export async function deleteSavedAnswer(id: string): Promise<SavedAnswer[]> {
  const existing = await loadSavedAnswers();
  return saveSavedAnswers(existing.filter((item) => item.id !== id));
}

export async function clearSavedAnswers(): Promise<void> {
  await browser.storage.local.remove(ANSWERS_KEY);
}
