export interface VoidPerfSnapshot {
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
  const __VOID_CANONICAL_URL__: string | undefined;
  const __VOID_LOG_LEVEL__: string | undefined;
  const __VOID_BUILD_VERSION__: string | undefined;

  interface Window {
    __VOID_PERF__?: VoidPerfSnapshot;
  }
}

export {};
