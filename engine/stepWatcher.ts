import { scanFormFields } from './scanner';

export interface StepWatcherCallbacks {
  onStepChanged: () => void;
  onRescanNeeded: () => void;
}

export class StepWatcher {
  private observer: MutationObserver | null = null;
  private debounceTimer: number | null = null;
  private lastFieldSignature = '';
  private lastUrl = '';
  private callbacks: StepWatcherCallbacks;

  constructor(callbacks: StepWatcherCallbacks) {
    this.callbacks = callbacks;
  }

  private computeFieldSignature(): string {
    const fields = scanFormFields(document);
    return fields.map((f) => `${f.kind}:${f.name || f.domId || f.label}`).join('|');
  }

  start(): void {
    this.stop();
    this.lastFieldSignature = this.computeFieldSignature();
    this.lastUrl = window.location.href;

    this.observer = new MutationObserver((mutations) => {
      // Ignore mutations inside our own floating panel
      const relevant = mutations.some((m) => {
        const target = m.target as HTMLElement | null;
        return !target?.closest?.('#job-autofill-panel-host');
      });
      if (!relevant) return;

      if (this.debounceTimer !== null) {
        window.clearTimeout(this.debounceTimer);
      }
      this.debounceTimer = window.setTimeout(() => {
        this.evaluateChanges();
      }, 300);
    });

    if (document.body) {
      this.observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'aria-invalid'],
      });
    }

    window.addEventListener('hashchange', this.handleUrlChange);
    window.addEventListener('popstate', this.handleUrlChange);
  }

  private handleUrlChange = (): void => {
    if (window.location.href !== this.lastUrl) {
      this.lastUrl = window.location.href;
      this.lastFieldSignature = this.computeFieldSignature();
      this.callbacks.onStepChanged();
    }
  };

  private evaluateChanges(): void {
    const newUrl = window.location.href;
    const newSig = this.computeFieldSignature();

    if (newUrl !== this.lastUrl) {
      this.lastUrl = newUrl;
      this.lastFieldSignature = newSig;
      this.callbacks.onStepChanged();
      return;
    }

    if (newSig !== this.lastFieldSignature) {
      const oldParts = new Set(this.lastFieldSignature.split('|').filter(Boolean));
      const newParts = new Set(newSig.split('|').filter(Boolean));
      let added = 0;
      let removed = 0;
      for (const p of newParts) if (!oldParts.has(p)) added++;
      for (const p of oldParts) if (!newParts.has(p)) removed++;

      this.lastFieldSignature = newSig;

      // Significant swap (multiple fields replaced) -> new step; small addition -> conditional field rescan
      if (removed >= 2 && added >= 1) {
        this.callbacks.onStepChanged();
      } else {
        this.callbacks.onRescanNeeded();
      }
      return;
    }

    // Check if validation errors appeared without field list changing
    const hasErrors = Boolean(
      document.querySelector('[aria-invalid="true"], [role="alert"], .error-message, .is-invalid'),
    );
    if (hasErrors) {
      this.callbacks.onRescanNeeded();
    }
  }

  stop(): void {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    window.removeEventListener('hashchange', this.handleUrlChange);
    window.removeEventListener('popstate', this.handleUrlChange);
  }
}
