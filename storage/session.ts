import { browser } from 'wxt/browser';

export interface TabSessionState {
  active: boolean;
  step: number;
  startedAt: string;
}

function sessionKey(tabId: number): string {
  return `session_tab_${tabId}`;
}

export async function getTabSession(
  tabId: number,
): Promise<TabSessionState | null> {
  const key = sessionKey(tabId);
  const result = await browser.storage.session.get(key);
  const val = result[key] as TabSessionState | undefined;
  return val ?? null;
}

export async function setTabSession(
  tabId: number,
  state: TabSessionState,
): Promise<void> {
  await browser.storage.session.set({ [sessionKey(tabId)]: state });
}

export async function clearTabSession(tabId: number): Promise<void> {
  await browser.storage.session.remove(sessionKey(tabId));
}
