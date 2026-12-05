/** The small part of React that Sveltia exposes as CMS.React and the editorial tools use (no React dependency needed). */
/* eslint-disable @typescript-eslint/no-explicit-any */
export interface MiniReact {
  createElement: (type: any, props?: Record<string, any> | null, ...children: any[]) => any;
  useState: <T>(init: T) => [T, (v: T | ((prev: T) => T)) => void];
  useEffect: (fn: () => void | (() => void), deps?: unknown[]) => void;
  useRef: <T>(init: T | null) => { current: T | null };
}
