import { isSubmitLikeTarget } from './buttons';
import { type FillContext, fillScannedFields } from './filler';
import { scanFormFields } from './scanner';
import type { FieldDescriptor, FieldResult } from './types';

export type RepeaterKind = 'experience' | 'education';

export interface RepeaterSection {
  id: string;
  kind: RepeaterKind;
  container: HTMLElement;
  addButton: HTMLElement | null;
  blocks: HTMLElement[];
}

const MAX_REPEATER_ENTRIES = 6;

const EXP_HEADING_RE = /\b(work experience|employment history|experience|work history|positions)\b/i;
const EDU_HEADING_RE = /\b(education|academic background|academic history|qualifications)\b/i;
const ADD_BTN_RE = /\b(add\s+experience|add\s+another|add\s+education|add\s+position|add\s+employer|\+\s*add|add)\b/i;
const REMOVE_BTN_RE = /\b(remove|delete|clear|trash|discard)\b/i;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function classifyRepeaterHeading(text: string): RepeaterKind | null {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  if (EXP_HEADING_RE.test(clean)) return 'experience';
  if (EDU_HEADING_RE.test(clean)) return 'education';
  return null;
}

export function isSafeAddButton(el: HTMLElement): boolean {
  if (isSubmitLikeTarget(el)) return false;
  const text = `${el.textContent ?? ''} ${el.getAttribute('aria-label') ?? ''}`
    .replace(/\s+/g, ' ')
    .trim();
  if (!text || REMOVE_BTN_RE.test(text)) return false;
  return ADD_BTN_RE.test(text);
}

function findEntryBlocks(container: HTMLElement): HTMLElement[] {
  const explicit = Array.from(
    container.querySelectorAll<HTMLElement>(
      ':scope > .repeater-item, :scope > .entry-block, :scope > [data-repeater-item], :scope > fieldset, :scope > .experience-item, :scope > .education-item',
    ),
  );
  if (explicit.length > 0) return explicit;

  // Fallback: direct child containers that hold form fields
  const children = Array.from(container.children).filter(
    (c): c is HTMLElement =>
      c instanceof HTMLElement &&
      c.querySelector('input, select, textarea') !== null,
  );
  return children.length > 0 ? children : [container];
}

export function detectRepeatingSections(
  doc: Document = document,
): RepeaterSection[] {
  const sections: RepeaterSection[] = [];
  const candidates = Array.from(
    doc.querySelectorAll<HTMLElement>('section, fieldset, [data-repeater], .repeater-section, div'),
  );
  const seenContainers = new Set<HTMLElement>();

  for (const container of candidates) {
    if (container.closest('#job-autofill-panel-host')) continue;
    // Only consider containers with a direct heading/legend
    const heading = container.querySelector<HTMLElement>(
      ':scope > legend, :scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > [role="heading"]',
    );
    if (!heading) continue;

    const kind = classifyRepeaterHeading(heading.textContent ?? '');
    if (!kind) continue;

    // Avoid nested duplicates
    let parent = container.parentElement;
    let nested = false;
    while (parent) {
      if (seenContainers.has(parent)) {
        nested = true;
        break;
      }
      parent = parent.parentElement;
    }
    if (nested) continue;

    const buttons = Array.from(
      container.querySelectorAll<HTMLElement>('button, a[role="button"], a.add-btn'),
    );
    const addButton = buttons.find((b) => isSafeAddButton(b)) ?? null;
    const blocks = findEntryBlocks(container);

    // Must have an Add button or multiple already-rendered blocks to qualify as a repeater
    if (!addButton && blocks.length < 2) continue;

    seenContainers.add(container);
    sections.push({
      id: `${kind}-${sections.length + 1}`,
      kind,
      container,
      addButton,
      blocks,
    });
  }

  return sections;
}

function scanFieldsInElement(rootEl: HTMLElement): FieldDescriptor[] {
  const all = scanFormFields(rootEl.ownerDocument ?? document);
  return all.filter((f) => rootEl.contains(f.element));
}

async function waitForNewBlockOrDialog(
  section: RepeaterSection,
  prevCount: number,
  timeoutMs = 2000,
): Promise<{ block: HTMLElement | null; dialog: HTMLElement | null }> {
  const doc = section.container.ownerDocument ?? document;
  const start = Date.now();
  while (Date.now() - start <= timeoutMs) {
    const dialog = doc.querySelector<HTMLElement>(
      '[role="dialog"]:not(#job-autofill-panel-host *), [aria-modal="true"]:not(#job-autofill-panel-host *)',
    );
    if (dialog && dialog.querySelector('input, select, textarea')) {
      return { block: null, dialog };
    }
    const blocks = findEntryBlocks(section.container);
    if (blocks.length > prevCount) {
      return { block: blocks[blocks.length - 1] ?? null, dialog: null };
    }
    await sleep(50);
  }
  return { block: null, dialog: null };
}

function findDialogConfirmButton(dialog: HTMLElement): HTMLElement | null {
  const buttons = Array.from(
    dialog.querySelectorAll<HTMLElement>('button, input[type="button"]'),
  );
  return (
    buttons.find((b) => {
      if (isSubmitLikeTarget(b)) return false;
      const txt = (b.textContent ?? (b as HTMLInputElement).value ?? '')
        .trim()
        .toLowerCase();
      return /^(save|add|confirm|done|ok)$/.test(txt);
    }) ?? null
  );
}

export interface RepeaterFillOutput {
  results: FieldResult[];
  handledElements: Set<HTMLElement>;
}

export async function fillRepeatingSections(
  ctx: FillContext,
  filledBlocks: WeakSet<HTMLElement>,
  doc: Document = document,
): Promise<RepeaterFillOutput> {
  const sections = detectRepeatingSections(doc);
  const allResults: FieldResult[] = [];
  const handledElements = new Set<HTMLElement>();

  for (const section of sections) {
    const entries =
      section.kind === 'experience'
        ? ctx.profile.experience
        : ctx.profile.education;

    if (!entries || entries.length === 0) continue;

    const targetCount = Math.min(entries.length, MAX_REPEATER_ENTRIES);

    for (let i = 0; i < targetCount; i++) {
      const entry = entries[i];
      if (!entry) continue;

      let targetBlock: HTMLElement | null = section.blocks[i] ?? null;
      let activeDialog: HTMLElement | null = null;

      if (!targetBlock) {
        if (!section.addButton || !isSafeAddButton(section.addButton)) {
          break;
        }
        const prevCount = findEntryBlocks(section.container).length;
        section.addButton.click();
        const spawned = await waitForNewBlockOrDialog(section, prevCount, 2000);
        targetBlock = spawned.block;
        activeDialog = spawned.dialog;

        if (!targetBlock && !activeDialog) {
          break;
        }
        section.blocks = findEntryBlocks(section.container);
      }

      const scopeEl = activeDialog ?? targetBlock;
      if (!scopeEl || filledBlocks.has(scopeEl)) {
        // Still mark fields as handled so generic pass doesn't overwrite them
        if (scopeEl) {
          scanFieldsInElement(scopeEl).forEach((f) => handledElements.add(f.element));
        }
        continue;
      }

      const scopedFields = scanFieldsInElement(scopeEl);
      if (scopedFields.length === 0) continue;

      const entryLabel =
        section.kind === 'experience'
          ? `Experience ${i + 1}: ${(entry as typeof ctx.profile.experience[number]).company || 'Entry'}`
          : `Education ${i + 1}: ${(entry as typeof ctx.profile.education[number]).school || 'Entry'}`;

      const scopedProfile =
        section.kind === 'experience'
          ? { ...ctx.profile, experience: [entry as typeof ctx.profile.experience[number]] }
          : { ...ctx.profile, education: [entry as typeof ctx.profile.education[number]] };

      const blockResults = await fillScannedFields(scopedFields, {
        ...ctx,
        profile: scopedProfile,
      });

      for (const r of blockResults) {
        r.groupLabel = entryLabel;
        allResults.push(r);
        handledElements.add(r.element);
      }

      filledBlocks.add(scopeEl);

      // If entry was inside a modal dialog, only click Save/Add if safe
      if (activeDialog) {
        const confirmBtn = findDialogConfirmButton(activeDialog);
        if (confirmBtn) {
          confirmBtn.click();
          await sleep(80);
          section.blocks = findEntryBlocks(section.container);
        } else {
          allResults.push({
            fieldId: `repeater-dialog-${i}`,
            label: entryLabel,
            normalizedLabel: entryLabel.toLowerCase(),
            kind: 'custom',
            status: 'low_confidence',
            confidence: 0.5,
            key: null,
            reason: 'please confirm this entry manually',
            required: false,
            hasValidationError: false,
            element: activeDialog,
            groupLabel: entryLabel,
          });
          break;
        }
      }
    }
  }

  return { results: allResults, handledElements };
}
