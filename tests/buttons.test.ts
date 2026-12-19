import { describe, expect, it } from 'vitest';
import { isSubmitLikeText } from '../engine/buttons';

describe('isSubmitLikeText safety guard', () => {
  it('blocks all submit-like button labels', () => {
    const submitLabels = [
      'Submit',
      'Submit Application',
      'Apply',
      'Apply Now',
      'Send Application',
      'Finish',
      'Complete Application',
      'Confirm and Submit',
      'Place Application',
      'Submit Form',
    ];
    for (const text of submitLabels) {
      expect(isSubmitLikeText({ text, type: 'submit' })).toBe(true);
      expect(isSubmitLikeText({ text, type: 'button' })).toBe(true);
    }
  });

  it('blocks ambiguous or empty buttons', () => {
    expect(isSubmitLikeText({ text: '' })).toBe(true);
    expect(isSubmitLikeText({ text: 'Done' })).toBe(true);
    expect(isSubmitLikeText({ text: 'Confirm' })).toBe(true);
    expect(isSubmitLikeText({ text: 'Save', type: 'submit' })).toBe(true);
  });

  it('allows confident Next-like buttons', () => {
    const nextLabels = [
      'Next',
      'Continue',
      'Save and Continue',
      'Save & Continue',
      'Proceed',
      'Next Step',
      'Go to Next',
    ];
    for (const text of nextLabels) {
      expect(isSubmitLikeText({ text, type: 'button' })).toBe(false);
    }
  });
});
