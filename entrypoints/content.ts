import { browser } from 'wxt/browser';
import { resolveSiteAdapter } from '../engine/adapters/registry';
import {
  analyzeStepButtons,
  safeClickNextButton,
} from '../engine/buttons';
import { setNativeInputValue } from '../engine/domSetters';
import { fillScannedFields } from '../engine/filler';
import { extractJobContext, type JobContext } from '../engine/jobContext';
import { buildLearnCandidateFromBlur } from '../engine/learner';
import { fillRepeatingSections } from '../engine/repeaters';
import type { LearnCandidate } from '../panel/FloatingPanel';
import type {
  ExtensionMessage,
  SerializedResume,
  SerializedStepSummary,
} from '../engine/messages';
import { scanFormFields } from '../engine/scanner';
import { StepWatcher } from '../engine/stepWatcher';
import { debugLog, type FieldResult, type StepSummary } from '../engine/types';
import type { Profile, SavedAnswer, Settings } from '../schemas/profile';
import type { StoredResume } from '../storage/resume';
import type { TabSessionState } from '../storage/session';
import { applyFieldHighlights, clearFieldHighlights } from '../panel/highlighter';
import { PanelController } from '../panel/mountPanel';

interface BundleResponse {
  profile: Profile;
  settings: Settings;
  savedAnswers: SavedAnswer[];
  resume: SerializedResume | null;
}

function hydrateResume(serialized: SerializedResume | null): StoredResume | null {
  if (!serialized) return null;
  const uint8 = new Uint8Array(serialized.bytes);
  const blob = new Blob([uint8], { type: serialized.meta.type });
  return { blob, meta: serialized.meta };
}

function toSerializedSummary(summary: StepSummary): SerializedStepSummary {
  return {
    step: summary.step,
    totalFields: summary.totalFields,
    filledCount: summary.filledCount,
    lowConfidenceCount: summary.lowConfidenceCount,
    needsAttentionCount: summary.needsAttentionCount,
    skippedCount: summary.skippedCount,
    results: summary.results.map((r) => ({
      fieldId: r.fieldId,
      label: r.label,
      normalizedLabel: r.normalizedLabel,
      status: r.status,
      confidence: r.confidence,
      key: r.key,
      reason: r.reason,
      required: r.required,
      hasValidationError: r.hasValidationError,
      groupLabel: r.groupLabel,
    })),
  };
}

function buildSummary(step: number, results: FieldResult[]): StepSummary {
  let filledCount = 0;
  let lowConfidenceCount = 0;
  let needsAttentionCount = 0;
  let skippedCount = 0;

  for (const r of results) {
    if (r.status === 'filled') filledCount++;
    else if (r.status === 'low_confidence' || r.status === 'template_filled')
      lowConfidenceCount++;
    else if (r.status === 'skipped_existing') skippedCount++;
    else needsAttentionCount++;
  }

  return {
    step,
    totalFields: results.length,
    filledCount,
    lowConfidenceCount,
    needsAttentionCount,
    skippedCount,
    results,
  };
}

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  runAt: 'document_idle',
  main() {
    // Dormant by default: nothing is scanned or modified until Start or active session
    const isTopFrame = window === window.top;
    const panel = new PanelController();
    const manuallyEdited = new Set<HTMLElement>();
    let filledRepeaterBlocks = new WeakSet<HTMLElement>();
    let active = false;
    let currentStep = 1;
    let latestSummary: StepSummary | null = null;
    let currentBundle: BundleResponse | null = null;
    let learnCandidate: LearnCandidate | null = null;
    let jobContextOverride: JobContext | null = null;
    const stepWatcher = new StepWatcher({
      onStepChanged: () => {
        if (!active) return;
        currentStep += 1;
        void runScanAndFill(currentStep);
      },
      onRescanNeeded: () => {
        if (!active) return;
        void runScanAndFill(currentStep);
      },
    });

    const handleTrustedInput = (e: Event) => {
      if (!active || !e.isTrusted) return;
      const target = e.target;
      if (target instanceof HTMLElement) {
        manuallyEdited.add(target);
      }
    };

    const handleBlur = (e: FocusEvent) => {
      if (!active || !isTopFrame || !latestSummary) return;
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.closest('#job-autofill-panel-host')) return;
      const candidate = buildLearnCandidateFromBlur(target, latestSummary.results);
      if (candidate) {
        learnCandidate = candidate;
        renderPanel();
      }
    };

    function renderPanel(): void {
      if (!isTopFrame || !latestSummary || !currentBundle?.settings.showPanel) {
        return;
      }
      const adapter = resolveSiteAdapter(new URL(window.location.href), document);
      const btnAnalysis = analyzeStepButtons(document);
      const activeJobCtx =
        jobContextOverride ?? extractJobContext(document, window.location.href);
      panel.mount({
        summary: latestSummary,
        adapterName: adapter.displayName,
        jobContext: activeJobCtx,
        canContinue: Boolean(btnAnalysis.nextButton),
        isFinalStep: btnAnalysis.isFinalStep,
        isReviewOnlyStep: latestSummary.totalFields === 0,
        learnCandidate,
        onRescan: () => {
          void runScanAndFill(currentStep);
        },
        onContinue: () => {
          if (btnAnalysis.nextButton) {
            safeClickNextButton(btnAnalysis.nextButton);
          }
        },
        onStop: () => {
          void stopSession();
        },
        onSaveLearnedAnswer: (candidate) => {
          void browser.runtime
            .sendMessage({
              type: 'BG_SAVE_ANSWER',
              questionPattern: candidate.questionPattern,
              answer: candidate.answer,
            })
            .then(() => {
              learnCandidate = null;
              renderPanel();
            });
        },
        onDismissLearn: () => {
          learnCandidate = null;
          renderPanel();
        },
        onUpdateJobContext: (ctx) => {
          jobContextOverride = ctx;
          void runScanAndFill(currentStep);
        },
        onClearField: (res) => {
          if (
            res.element instanceof HTMLInputElement ||
            res.element instanceof HTMLTextAreaElement ||
            res.element.tagName.toLowerCase() === 'textarea' ||
            res.element.tagName.toLowerCase() === 'input'
          ) {
            setNativeInputValue(
              res.element as HTMLInputElement | HTMLTextAreaElement,
              '',
            );
          }
          manuallyEdited.add(res.element);
          void runScanAndFill(currentStep);
        },
        onSkipField: (res) => {
          manuallyEdited.add(res.element);
          void runScanAndFill(currentStep);
        },
        onEditTemplate: () => {
          void browser.runtime.sendMessage({ type: 'BG_OPEN_OPTIONS' });
        },
      });
    }

    async function runScanAndFill(stepNumber = currentStep): Promise<StepSummary> {
      const bundle = (await browser.runtime.sendMessage({
        type: 'BG_GET_BUNDLE',
      })) as BundleResponse;
      currentBundle = bundle;

      const t0 = performance.now();
      const adapter = resolveSiteAdapter(new URL(window.location.href), document);
      adapter.preScan?.(document);
      const activeJobCtx =
        jobContextOverride ?? extractJobContext(document, window.location.href);
      const fillCtx = {
        profile: bundle.profile,
        settings: bundle.settings,
        savedAnswers: bundle.savedAnswers,
        resume: hydrateResume(bundle.resume),
        manuallyEdited,
        adapter,
        jobContext: activeJobCtx,
      };
      const repeaterOut = await fillRepeatingSections(
        fillCtx,
        filledRepeaterBlocks,
        document,
      );
      const fields = scanFormFields(document).filter(
        (f) => !repeaterOut.handledElements.has(f.element),
      );
      const genericResults = await fillScannedFields(fields, fillCtx);
      const results = [...repeaterOut.results, ...genericResults];
      debugLog(`Scanned & filled ${results.length} fields in ${Math.round(performance.now() - t0)}ms`);

      const summary = buildSummary(stepNumber, results);
      latestSummary = summary;
      applyFieldHighlights(results, bundle.settings.highlightFields);
      renderPanel();

      await browser.runtime.sendMessage({
        type: 'BG_UPDATE_STEP',
        step: stepNumber,
        summary: toSerializedSummary(summary),
      });

      return summary;
    }

    async function activateSession(stepNumber = 1): Promise<StepSummary> {
      if (!active) {
        active = true;
        document.addEventListener('input', handleTrustedInput, true);
        document.addEventListener('change', handleTrustedInput, true);
        document.addEventListener('blur', handleBlur, true);
        if (isTopFrame) {
          stepWatcher.start();
        }
      }
      currentStep = stepNumber;
      return runScanAndFill(stepNumber);
    }

    async function stopSession(): Promise<void> {
      active = false;
      learnCandidate = null;
      filledRepeaterBlocks = new WeakSet<HTMLElement>();
      stepWatcher.stop();
      document.removeEventListener('input', handleTrustedInput, true);
      document.removeEventListener('change', handleTrustedInput, true);
      document.removeEventListener('blur', handleBlur, true);
      clearFieldHighlights(document);
      if (isTopFrame) {
        panel.unmount();
      }
    }

    browser.runtime.onMessage.addListener(
      (msg: unknown): Promise<unknown> | undefined => {
        const message = msg as ExtensionMessage;
        if (!message || typeof message.type !== 'string') return undefined;

        if (message.type === 'START_AUTOFILL' || message.type === 'RESCAN_AUTOFILL') {
          return activateSession(currentStep).then((summary) => ({
            ok: true,
            summary: toSerializedSummary(summary),
          }));
        }

        if (message.type === 'STOP_AUTOFILL') {
          return stopSession().then(() => ({ ok: true }));
        }

        if (message.type === 'GET_STATUS') {
          return Promise.resolve({
            active,
            summary: latestSummary ? toSerializedSummary(latestSummary) : null,
          });
        }

        return undefined;
      },
    );

    // Check if this tab has an active multi-step session (e.g. after full-page reload)
    void (async () => {
      try {
        const session = (await browser.runtime.sendMessage({
          type: 'BG_GET_SESSION',
        })) as TabSessionState | null;
        if (session?.active) {
          await activateSession(session.step || 1);
        }
      } catch {
        // Extension context unavailable
      }
    })();
  },
});
