import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// React Flow depends on ResizeObserver, DOMMatrixReadOnly, and a few
// other browser APIs that jsdom does not implement. We stub them here
// so component tests can mount React Flow without a real browser.

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

(globalThis as unknown as { ResizeObserver: typeof ResizeObserverStub }).ResizeObserver =
  ResizeObserverStub;

if (typeof (globalThis as { DOMMatrixReadOnly?: unknown }).DOMMatrixReadOnly === 'undefined') {
  class DOMMatrixReadOnlyStub {
    public readonly m22 = 1;
    public constructor(_init?: unknown) {}
  }
  (globalThis as unknown as { DOMMatrixReadOnly: typeof DOMMatrixReadOnlyStub }).DOMMatrixReadOnly =
    DOMMatrixReadOnlyStub;
}

// Provide a minimal HTMLCanvasElement getContext stub so React Flow's
// measurement code does not throw in jsdom.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as HTMLCanvasElement['getContext'];
}

afterEach(() => {
  cleanup();
});
