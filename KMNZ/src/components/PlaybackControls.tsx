interface PlaybackControlsProps {
  visualizationVisible?: boolean
  visualizationEnabled?: boolean
  visualizationPending?: boolean
  visualizationError?: string | null
  onStartVisualization?: () => void
  onStopVisualization?: () => void
}

export default function PlaybackControls({ visualizationVisible = true, visualizationEnabled = false, visualizationPending = false, visualizationError, onStartVisualization, onStopVisualization }: PlaybackControlsProps) {
  const active = visualizationEnabled || visualizationPending
  const closeVisualization = active && visualizationVisible
  const visualizationLabel = active && !visualizationVisible ? '在 MV 显示音频可视化' : visualizationPending ? '等待标签页共享，点击取消' : active ? '关闭音频可视化' : '开启音频可视化'
  return (
    <span className="visualizer-control">
      <button type="button" className="playback-control" role="switch" aria-label="音频可视化" aria-checked={active} aria-busy={visualizationPending || undefined} aria-description={visualizationLabel} onClick={closeVisualization ? onStopVisualization : onStartVisualization}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 10v4m4-8v12m4-15v18m4-15v12m4-8v4" /></svg>
      </button>
      {visualizationError && <span className="visualizer-error" role="alert">{visualizationError}</span>}
    </span>
  )
}
