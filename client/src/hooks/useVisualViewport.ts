import { useState, useEffect, useCallback } from 'react';

interface VisualViewportState {
  height: number;
  offsetTop: number;
  offsetBottom: number;
  isKeyboardOpen: boolean;
  keyboardHeight: number;
}

export function useVisualViewport(): VisualViewportState {
  const [state, setState] = useState<VisualViewportState>({
    height: typeof window !== 'undefined' ? window.innerHeight : 0,
    offsetTop: 0,
    offsetBottom: 0,
    isKeyboardOpen: false,
    keyboardHeight: 0,
  });

  const updateViewport = useCallback(() => {
    if (typeof window === 'undefined') return;

    const vv = window.visualViewport;
    if (vv) {
      const windowHeight = window.innerHeight;
      const viewportHeight = vv.height;
      const keyboardHeight = Math.max(0, windowHeight - viewportHeight - vv.offsetTop);
      const isKeyboardOpen = keyboardHeight > 100;

      setState({
        height: viewportHeight,
        offsetTop: vv.offsetTop,
        offsetBottom: keyboardHeight,
        isKeyboardOpen,
        keyboardHeight: isKeyboardOpen ? keyboardHeight : 0,
      });
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', updateViewport);
      vv.addEventListener('scroll', updateViewport);
      updateViewport();

      return () => {
        vv.removeEventListener('resize', updateViewport);
        vv.removeEventListener('scroll', updateViewport);
      };
    }
  }, [updateViewport]);

  return state;
}
