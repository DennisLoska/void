export interface LoskaPerfSnapshot {
  readonly longTasks: number;
  readonly maxLongTaskMs: number;
  readonly cls: number;
  readonly lcpMs: number;
  readonly stageLoaded: boolean;
  readonly stageFps: number;
  readonly stageFrameAvgMs: number;
  readonly stageFrameMaxMs: number;
}

declare global {
  const __LOSKA_CANONICAL_URL__: string | undefined;
  const __LOSKA_LOG_LEVEL__: string | undefined;
  const __LOSKA_BUILD_VERSION__: string | undefined;

  interface Window {
    __LOSKA_PERF__?: LoskaPerfSnapshot;
  }
}

export {};
