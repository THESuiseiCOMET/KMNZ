import { useCallback, useLayoutEffect, useRef, useState } from 'react'

const overscanRows = 3
export const musicGridWindowThreshold = 24

interface RowWindow {
  columns: number
  firstRow: number
  endRow: number
}

export function musicGridRows(count: number, columns: number, stride: number, top: number, height: number): RowWindow {
  const rows = Math.ceil(count / columns)
  const firstRow = Math.max(0, Math.min(rows - 1, Math.floor(-top / stride) - overscanRows))
  const endRow = Math.min(rows, Math.max(firstRow + 1, Math.ceil((height - top) / stride) + overscanRows))
  return { columns, firstRow, endRow }
}

function initialRows(): RowWindow {
  const columns = typeof window === 'undefined' ? 3
    : window.matchMedia('(max-width: 600px)').matches ? 1
      : window.matchMedia('(max-width: 920px)').matches ? 2 : 3
  return { columns, firstRow: 0, endRow: 9 }
}

function measureGrid(grid: HTMLDivElement | null) {
  if (!grid) return null
  const rect = grid.getBoundingClientRect()
  if (rect.width === 0) return null
  const style = getComputedStyle(grid)
  const columns = Number(style.getPropertyValue('--music-columns'))
  const stride = parseFloat(style.gridAutoRows) + parseFloat(style.rowGap)
  return columns > 0 && stride > 0 ? { rect, columns, stride } : null
}

export function useMusicGridWindow(count: number, enabled: boolean, listKey: string) {
  const gridRef = useRef<HTMLDivElement>(null)
  const [windowedRows, setWindowedRows] = useState(() => ({ key: listKey, ...initialRows() }))
  const refresh = useCallback(() => {
    const geometry = measureGrid(gridRef.current)
    if (!geometry) return
    const { columns, stride, rect } = geometry
    const rows = musicGridRows(count, columns, stride, rect.top, window.innerHeight)
    setWindowedRows(current => current.key === listKey && current.firstRow === rows.firstRow
      && current.endRow === rows.endRow && current.columns === rows.columns ? current : { key: listKey, ...rows })
  }, [count, listKey])

  useLayoutEffect(() => {
    const grid = gridRef.current
    if (!enabled || !grid) return
    refresh()
    const observer = new ResizeObserver(refresh)
    observer.observe(grid)
    window.addEventListener('scroll', refresh, { passive: true })
    window.addEventListener('resize', refresh)
    grid.addEventListener('route-scroll-restored', refresh)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', refresh)
      window.removeEventListener('resize', refresh)
      grid.removeEventListener('route-scroll-restored', refresh)
    }
  }, [enabled, refresh])

  const reveal = useCallback((index: number) => {
    const geometry = measureGrid(gridRef.current)
    if (!enabled || index < 0 || !geometry) return
    const { rect, columns, stride } = geometry
    const offset = Math.floor(index / columns) * stride
    window.scrollTo({ top: window.scrollY + rect.top + offset + stride / 2 - window.innerHeight / 2, behavior: 'instant' })
    refresh()
  }, [enabled, refresh])

  const rows = windowedRows.key === listKey ? windowedRows : initialRows()
  const totalRows = Math.ceil(count / rows.columns)
  const endRow = Math.min(rows.endRow, totalRows)
  return {
    gridRef, reveal,
    first: enabled ? Math.min(rows.firstRow, endRow) * rows.columns : 0,
    end: enabled ? Math.min(count, endRow * rows.columns) : count,
    rowsBefore: enabled ? Math.min(rows.firstRow, endRow) : 0,
    rowsAfter: enabled ? totalRows - endRow : 0,
  }
}
