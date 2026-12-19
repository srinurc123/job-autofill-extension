import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import type { SerializedStepSummary } from '../../engine/messages';
import { hasProfileData } from '../../schemas/profile';
import { loadProfile } from '../../storage/profile';
import { getTabSession } from '../../storage/session';

export function App() {
  const [loading, setLoading] = useState(true);
  const [hasProfile, setHasProfile] = useState(false);
  const [tabId, setTabId] = useState<number | null>(null);
  const [active, setActive] = useState(false);
  const [summary, setSummary] = useState<SerializedStepSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      const [profile, tabs] = await Promise.all([
        loadProfile(),
        browser.tabs.query({ active: true, currentWindow: true }),
      ]);
      setHasProfile(hasProfileData(profile));
      const currentTab = tabs[0];
      if (currentTab?.id !== undefined) {
        setTabId(currentTab.id);
        const sess = await getTabSession(currentTab.id);
        setActive(Boolean(sess?.active));
        const sumKey = `summary_tab_${currentTab.id}`;
        const stored = await browser.storage.session.get(sumKey);
        if (stored[sumKey]) {
          setSummary(stored[sumKey] as SerializedStepSummary);
        }
      }
      setLoading(false);
    }
    void init();
  }, []);

  const handleStart = async () => {
    if (tabId === null) return;
    setErrorMsg(null);
    const res = (await browser.runtime.sendMessage({
      type: 'BG_START_TAB',
      tabId,
    })) as { ok?: boolean; summary?: SerializedStepSummary; error?: string } | undefined;

    if (res?.ok) {
      setActive(true);
      if (res.summary) setSummary(res.summary);
    } else {
      setErrorMsg(
        res?.error ??
          'Could not connect to this page. Try reloading the tab or check if this is a restricted browser page.',
      );
    }
  };

  const handleStop = async () => {
    if (tabId === null) return;
    await browser.runtime.sendMessage({
      type: 'BG_STOP_TAB',
      tabId,
    });
    setActive(false);
    setSummary(null);
  };

  const openOptions = () => {
    void browser.runtime.openOptionsPage();
  };

  return (
    <div className="w-[420px] p-4 space-y-3 bg-white text-slate-900">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold text-slate-900">Job Autofill</h1>
          <p className="text-[11px] text-slate-500">
            Local-only • Never auto-submits
          </p>
        </div>
        <button
          type="button"
          onClick={openOptions}
          className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
        >
          Options
        </button>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">Loading...</p>
      ) : !hasProfile ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
          <p className="text-xs text-amber-900 font-medium">
            No profile found yet.
          </p>
          <p className="text-[11px] text-amber-800">
            Add your name, contact info, experience, and resume locally before
            starting.
          </p>
          <button
            type="button"
            onClick={openOptions}
            className="w-full py-2 px-3 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            Set up your profile
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => void handleStart()}
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-xs cursor-pointer"
            >
              {active ? 'Rescan & Fill This Page' : 'Start on this page'}
            </button>

            {active && (
              <button
                type="button"
                onClick={() => void handleStop()}
                className="w-full py-1.5 px-3 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
              >
                Stop
              </button>
            )}
          </div>

          {summary && (
            <div className="rounded-md bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
              <span className="font-medium">Step {summary.step}:</span>{' '}
              {summary.totalFields} fields found,{' '}
              <span className="text-emerald-700 font-medium">
                {summary.filledCount} filled
              </span>
              ,{' '}
              <span className="text-red-700 font-medium">
                {summary.needsAttentionCount + summary.lowConfidenceCount} need
                attention
              </span>
            </div>
          )}

          {errorMsg && (
            <p className="text-xs text-red-600" role="alert">
              {errorMsg}
            </p>
          )}
        </>
      )}
    </div>
  );
}

export default App;
