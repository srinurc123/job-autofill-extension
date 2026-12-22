
import { browser } from 'wxt/browser';
import type {
  ExtensionMessage,
  SerializedResume,
  SerializedStepSummary,
} from '../engine/messages';
import { loadSavedAnswers, upsertSavedAnswer } from '../storage/answers';
import { loadProfile } from '../storage/profile';
import { loadResume } from '../storage/resume';
import {
  clearTabSession,
  getTabSession,
  setTabSession,
} from '../storage/session';
import { loadSettings } from '../storage/settings';

function summaryKey(tabId: number): string {
  return `summary_tab_${tabId}`;
}

async function serializeResume(): Promise<SerializedResume | null> {
  const stored = await loadResume();
  if (!stored) return null;
  const buf = await stored.blob.arrayBuffer();
  return {
    bytes: Array.from(new Uint8Array(buf)),
    meta: stored.meta,
  };
}

async function isActiveSenderTab(
  sender: { tab?: { id?: number } },
): Promise<number | null> {
  const tabId = sender.tab?.id;
  if (typeof tabId !== 'number') return null;
  const session = await getTabSession(tabId);
  if (!session?.active) return null;
  return tabId;
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener(
    (msg: unknown, sender): Promise<unknown> | undefined => {
      const message = msg as ExtensionMessage;
      if (!message || typeof message.type !== 'string') return undefined;

      switch (message.type) {
        case 'BG_START_TAB': {
          // Only extension UI pages (popup/options) may start a tab session
          if (sender.tab) return undefined;
          return (async () => {
            await setTabSession(message.tabId, {
              active: true,
              step: 1,
              startedAt: new Date().toISOString(),
            });
            try {
              const res = await browser.tabs.sendMessage(message.tabId, {
                type: 'START_AUTOFILL',
              });
              return res;
            } catch {
              return { ok: false, error: 'Could not reach tab content script' };
            }
          })();
        }

        case 'BG_STOP_TAB': {
          // Only extension UI pages (popup/options) may stop a tab session via tabId
          if (sender.tab) return undefined;
          return (async () => {
            await clearTabSession(message.tabId);
            await browser.storage.session.remove(summaryKey(message.tabId));
            try {
              await browser.tabs.sendMessage(message.tabId, {
                type: 'STOP_AUTOFILL',
              });
            } catch {
              // Tab may not have content script loaded
            }
            return { ok: true };
          })();
        }

        case 'BG_GET_SESSION': {
          return (async () => {
            const tabId = sender.tab?.id;
            if (typeof tabId !== 'number') return null;
            return getTabSession(tabId);
          })();
        }

        case 'BG_GET_BUNDLE': {
          return (async () => {
            // Only return profile & resume to tabs with an active user-started session
            const tabId = await isActiveSenderTab(sender);
            if (tabId === null) {
              return { error: 'No active session for this tab' };
            }
            const [profile, settings, savedAnswers, resume] = await Promise.all([
              loadProfile(),
              loadSettings(),
              loadSavedAnswers(),
              serializeResume(),
            ]);
            return { profile, settings, savedAnswers, resume };
          })();
        }

        case 'BG_SAVE_ANSWER': {
          return (async () => {
            const tabId = await isActiveSenderTab(sender);
            if (tabId === null) return { ok: false };
            if (
              typeof message.questionPattern !== 'string' ||
              !message.questionPattern.trim() ||
              typeof message.answer !== 'string'
            ) {
              return { ok: false };
            }
            const updated = await upsertSavedAnswer(
              message.questionPattern,
              message.answer,
            );
            return { ok: true, count: updated.length };
          })();
        }

        case 'BG_UPDATE_STEP': {
          return (async () => {
            const tabId = await isActiveSenderTab(sender);
            if (tabId === null) return { ok: false };
            const current = await getTabSession(tabId);
            if (current) {
              await setTabSession(tabId, {
                ...current,
                step: message.step,
              });
            }
            if (message.summary) {
              await browser.storage.session.set({
                [summaryKey(tabId)]: message.summary as SerializedStepSummary,
              });
            }
            return { ok: true };
          })();
        }

        case 'BG_OPEN_OPTIONS': {
          return browser.runtime.openOptionsPage().then(() => ({ ok: true }));
        }

        default:
          return undefined;
      }
    },
  );

  // Clean up session state when a tab is closed
  browser.tabs.onRemoved.addListener((tabId) => {
    void clearTabSession(tabId);
    void browser.storage.session.remove(summaryKey(tabId));
  });
});
