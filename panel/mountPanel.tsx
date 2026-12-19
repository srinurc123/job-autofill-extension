import React from 'react';
import ReactDOM from 'react-dom/client';
import { FloatingPanel, type FloatingPanelProps } from './FloatingPanel';
import panelCss from './panel.css?inline';

const HOST_ID = 'job-autofill-panel-host';

export class PanelController {
  private host: HTMLElement | null = null;
  private root: ReactDOM.Root | null = null;

  mount(props: FloatingPanelProps): void {
    if (!this.host) {
      const existing = document.getElementById(HOST_ID);
      if (existing) existing.remove();

      this.host = document.createElement('div');
      this.host.id = HOST_ID;
      // Isolate panel inside Shadow DOM so host page styles cannot break it
      const shadow = this.host.attachShadow({ mode: 'open' });

      const styleEl = document.createElement('style');
      styleEl.textContent = panelCss;
      shadow.appendChild(styleEl);

      const container = document.createElement('div');
      shadow.appendChild(container);
      document.documentElement.appendChild(this.host);

      this.root = ReactDOM.createRoot(container);
    }

    this.root?.render(
      <React.StrictMode>
        <FloatingPanel {...props} />
      </React.StrictMode>,
    );
  }

  unmount(): void {
    if (this.root) {
      this.root.unmount();
      this.root = null;
    }
    if (this.host) {
      this.host.remove();
      this.host = null;
    }
  }
}
