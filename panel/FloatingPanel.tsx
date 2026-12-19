import React, { useRef, useState } from 'react';
import type { FieldResult, FillStatus, StepSummary } from '../engine/types';

export interface LearnCandidate {
  questionPattern: string;
  originalLabel: string;
  answer: string;
}

export interface FloatingPanelProps {
  summary: StepSummary;
  canContinue: boolean;
  isFinalStep: boolean;
  isReviewOnlyStep: boolean;
  learnCandidate: LearnCandidate | null;
  onRescan: () => void;
  onContinue: () => void;
  onStop: () => void;
  onSaveLearnedAnswer: (candidate: LearnCandidate) => void;
  onDismissLearn: () => void;
}

const STATUS_META: Record<
  FillStatus,
  { badge: string; icon: string; text: string }
> = {
  filled: {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    icon: '✓',
    text: 'Filled',
  },
  low_confidence: {
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    icon: '?',
    text: 'Check',
  },
  unmatched: {
    badge: 'bg-red-100 text-red-800 border-red-200',
    icon: '!',
    text: 'Needs you',
  },
  unsupported: {
    badge: 'bg-red-100 text-red-800 border-red-200',
    icon: '!',
    text: 'Manual',
  },
  skipped_existing: {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: '–',
    text: 'Skipped',
  },
};

export function FloatingPanel({
  summary,
  canContinue,
  isFinalStep,
  isReviewOnlyStep,
  learnCandidate,
  onRescan,
  onContinue,
  onStop,
  onSaveLearnedAnswer,
  onDismissLearn,
}: FloatingPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [pos, setPos] = useState({ x: 20, y: 20 });
  const [confirmRequiredWarning, setConfirmRequiredWarning] = useState(false);
  const dragOrigin = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragOrigin.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOrigin.current) return;
    const dx = e.clientX - dragOrigin.current.startX;
    const dy = e.clientY - dragOrigin.current.startY;
    setPos({
      x: Math.max(8, dragOrigin.current.origX - dx),
      y: Math.max(8, dragOrigin.current.origY + dy),
    });
  };

  const handlePointerUp = () => {
    dragOrigin.current = null;
  };

  const scrollToField = (res: FieldResult) => {
    try {
      res.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      res.element.focus({ preventScroll: true });
    } catch {
      // Ignore if element is detached
    }
  };

  const hasEmptyRequiredRed = summary.results.some(
    (r) =>
      r.required && (r.status === 'unmatched' || r.status === 'unsupported'),
  );

  const handleContinueClick = () => {
    if (hasEmptyRequiredRed && !confirmRequiredWarning) {
      setConfirmRequiredWarning(true);
      return;
    }
    setConfirmRequiredWarning(false);
    onContinue();
  };

  return (
    <aside
      aria-label="Job Autofill Review Panel"
      style={{
        position: 'fixed',
        top: `${pos.y}px`,
        right: `${pos.x}px`,
        zIndex: 2147483647,
      }}
      className="w-[330px] rounded-xl border border-slate-300 bg-white shadow-2xl text-slate-900 font-sans text-xs select-none"
    >
      {/* Header (draggable) */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="flex items-center justify-between px-3.5 py-2.5 bg-slate-900 text-white rounded-t-xl cursor-move"
      >
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm">Job Autofill</span>
          <span className="px-1.5 py-0.5 rounded bg-blue-600 text-[10px] font-semibold">
            Step {summary.step}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-[11px] cursor-pointer"
          >
            {collapsed ? 'Expand' : 'Minimize'}
          </button>
          <button
            type="button"
            onClick={onStop}
            className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-[11px] font-medium cursor-pointer"
          >
            Stop
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-3 space-y-2.5">
          {/* Status summary */}
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-md bg-emerald-50 border border-emerald-200 py-1.5">
              <div className="text-sm font-bold text-emerald-700">
                ✓ {summary.filledCount}
              </div>
              <div className="text-[10px] text-emerald-700">Filled</div>
            </div>
            <div className="rounded-md bg-amber-50 border border-amber-200 py-1.5">
              <div className="text-sm font-bold text-amber-700">
                ? {summary.lowConfidenceCount}
              </div>
              <div className="text-[10px] text-amber-700">Low conf.</div>
            </div>
            <div className="rounded-md bg-red-50 border border-red-200 py-1.5">
              <div className="text-sm font-bold text-red-700">
                ! {summary.needsAttentionCount}
              </div>
              <div className="text-[10px] text-red-700">Needs you</div>
            </div>
          </div>

          {isReviewOnlyStep && (
            <div className="rounded-md bg-blue-50 border border-blue-200 px-2.5 py-2 text-blue-900">
              Nothing to fill here. Review and submit yourself.
            </div>
          )}

          {isFinalStep && !isReviewOnlyStep && (
            <div className="rounded-md bg-amber-50 border border-amber-300 px-2.5 py-2 text-amber-900 font-medium">
              Final step reached. Review everything and click Submit yourself.
            </div>
          )}

          {/* Learner prompt */}
          {learnCandidate && (
            <div className="rounded-md bg-indigo-50 border border-indigo-200 p-2.5 space-y-1.5">
              <p className="font-medium text-indigo-950">
                Save this answer for next time?
              </p>
              <p className="text-[11px] text-indigo-800 truncate">
                Pattern: <span className="font-mono">{learnCandidate.questionPattern}</span>
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => onSaveLearnedAnswer(learnCandidate)}
                  className="px-2.5 py-1 rounded bg-indigo-600 text-white hover:bg-indigo-700 text-[11px] font-medium cursor-pointer"
                >
                  Save Answer
                </button>
                <button
                  type="button"
                  onClick={onDismissLearn}
                  className="px-2 py-1 rounded text-indigo-700 hover:bg-indigo-100 text-[11px] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Required fields warning before Continue */}
          {confirmRequiredWarning && (
            <div
              role="alert"
              className="rounded-md bg-red-50 border border-red-300 p-2.5 space-y-1.5"
            >
              <p className="text-red-900 font-medium">
                Some required fields are still empty. Continue anyway?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmRequiredWarning(false);
                    onContinue();
                  }}
                  className="px-2.5 py-1 rounded bg-red-600 text-white hover:bg-red-700 text-[11px] font-medium cursor-pointer"
                >
                  Continue anyway
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRequiredWarning(false)}
                  className="px-2 py-1 rounded bg-white border border-slate-300 text-slate-700 text-[11px] cursor-pointer"
                >
                  Stay & fix
                </button>
              </div>
            </div>
          )}

          {/* Field list */}
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-md">
            {summary.results.length === 0 ? (
              <div className="p-3 text-center text-slate-500">
                No fillable fields detected on this step.
              </div>
            ) : (
              summary.results.map((r) => {
                const meta = STATUS_META[r.status];
                return (
                  <button
                    key={r.fieldId}
                    type="button"
                    title={r.reason}
                    onClick={() => scrollToField(r)}
                    className="w-full text-left px-2.5 py-1.5 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-slate-800 truncate">
                        {r.label || '(unlabeled field)'}
                        {r.required && (
                          <span className="text-red-600 ml-0.5">*</span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {r.reason}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-medium ${meta.badge}`}
                    >
                      {meta.icon} {meta.text}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onRescan}
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
            >
              Rescan
            </button>

            {canContinue ? (
              <button
                type="button"
                onClick={handleContinueClick}
                className="flex-1 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium cursor-pointer"
              >
                Continue →
              </button>
            ) : (
              <span className="text-[11px] text-slate-500 text-right flex-1">
                {isFinalStep
                  ? 'Review & click Submit yourself'
                  : "Click the site's Next yourself"}
              </span>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
