// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { detectCustomControl, fillCustomControl } from '../engine/customControls';

describe('customControls adapters', () => {
  it('fills a React-Select-like control', async () => {
    document.body.innerHTML = `
      <div class="css-123-container">
        <div class="css-abc-control" role="combobox" aria-expanded="false">
          <div class="css-singleValue">Select...</div>
        </div>
      </div>
    `;
    const container = document.querySelector('.css-123-container') as HTMLElement;
    const ctrl = document.querySelector('[role="combobox"]') as HTMLElement;
    const singleVal = document.querySelector('.css-singleValue') as HTMLElement;

    ctrl.addEventListener('click', () => {
      if (!container.querySelector('.css-menu')) {
        const menu = document.createElement('div');
        menu.className = 'css-menu';
        menu.setAttribute('role', 'listbox');
        menu.innerHTML = `
          <div class="css-option" role="option">United States</div>
          <div class="css-option" role="option">India (+91)</div>
        `;
        menu.querySelectorAll('.css-option').forEach((opt) => {
          opt.addEventListener('click', () => {
            singleVal.textContent = opt.textContent ?? '';
            menu.remove();
          });
        });
        container.appendChild(menu);
      }
    });

    expect(detectCustomControl(ctrl)?.id).toBe('combobox-listbox');
    const res = await fillCustomControl(ctrl, 'India', {
      profileKey: 'personal.country',
      isLowConfidence: false,
    });
    expect(res.status).toBe('filled');
    expect(singleVal.textContent).toBe('India (+91)');
  });

  it('fills a portal-based ARIA combobox listbox', async () => {
    document.body.innerHTML = `
      <button id="cb" role="combobox" aria-haspopup="listbox" aria-controls="portal-lb">Select mode...</button>
    `;
    const btn = document.getElementById('cb') as HTMLElement;

    btn.addEventListener('click', () => {
      if (!document.getElementById('portal-lb')) {
        const lb = document.createElement('div');
        lb.id = 'portal-lb';
        lb.setAttribute('role', 'listbox');
        lb.innerHTML = `
          <div role="option" data-value="remote">Remote</div>
          <div role="option" data-value="hybrid">Hybrid</div>
          <div role="option" data-value="onsite">On-site</div>
        `;
        lb.querySelectorAll('[role="option"]').forEach((opt) => {
          opt.addEventListener('click', () => {
            btn.textContent = opt.textContent ?? '';
            lb.remove();
          });
        });
        document.body.appendChild(lb);
      }
    });

    const res = await fillCustomControl(btn, 'hybrid', {
      profileKey: 'preferences.preferredWorkMode',
      isLowConfidence: false,
    });
    expect(res.status).toBe('filled');
    expect(btn.textContent).toBe('Hybrid');
  });

  it('fills an Ant Design-like dropdown', async () => {
    document.body.innerHTML = `
      <div class="ant-select" id="ant1">
        <div class="ant-select-selector">
          <span class="ant-select-selection-item"></span>
        </div>
      </div>
    `;
    const ant = document.getElementById('ant1') as HTMLElement;
    const item = ant.querySelector('.ant-select-selection-item') as HTMLElement;

    ant.querySelector('.ant-select-selector')?.addEventListener('click', () => {
      const dd = document.createElement('div');
      dd.className = 'ant-select-dropdown';
      dd.setAttribute('role', 'listbox');
      dd.innerHTML = `
        <div class="ant-select-item-option" role="option">Male</div>
        <div class="ant-select-item-option" role="option">Decline to answer</div>
      `;
      dd.querySelectorAll('.ant-select-item-option').forEach((opt) => {
        opt.addEventListener('click', () => {
          item.textContent = opt.textContent ?? '';
          dd.remove();
        });
      });
      document.body.appendChild(dd);
    });

    const res = await fillCustomControl(ant, 'Decline to answer', {
      profileKey: 'demographic.gender',
      isLowConfidence: false,
    });
    expect(res.status).toBe('filled');
    expect(item.textContent).toBe('Decline to answer');
  });

  it('fills a Yes/No pill toggle group', async () => {
    document.body.innerHTML = `
      <div role="radiogroup" id="pills">
        <button type="button" role="radio" aria-checked="false">Yes</button>
        <button type="button" role="radio" aria-checked="false">No</button>
      </div>
    `;
    const group = document.getElementById('pills') as HTMLElement;
    const btns = group.querySelectorAll('button');
    btns.forEach((b) => {
      b.addEventListener('click', () => {
        btns.forEach((x) => x.setAttribute('aria-checked', 'false'));
        b.setAttribute('aria-checked', 'true');
      });
    });

    const res = await fillCustomControl(group, 'Yes', {
      profileKey: 'preferences.willingToRelocate',
      isLowConfidence: false,
    });
    expect(res.status).toBe('filled');
    expect(btns[0]?.getAttribute('aria-checked')).toBe('true');
  });
});
