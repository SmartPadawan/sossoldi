import styles from './Skeleton.module.css'

export function Skeleton({ width = '100%', height = 16 }: { width?: number | string; height?: number | string }) {
  return <span className={styles.skeleton} style={{ width, height }} aria-hidden="true" />
}

/** Placeholder for a list of expense rows. */
export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '8px 4px' }} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <Skeleton width={40} height={40} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Skeleton width="60%" height={14} />
            <Skeleton width="40%" height={12} />
          </div>
          <Skeleton width={64} height={16} />
        </div>
      ))}
    </div>
  )
}

/** Placeholder while a screen's code loads (first visit only). */
export function ScreenSkeleton() {
  return (
    <main style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '32px 20px' }} aria-busy="true">
      <Skeleton width="50%" height={36} />
      <Skeleton width="100%" height={120} />
      <RowsSkeleton rows={3} />
    </main>
  )
}
