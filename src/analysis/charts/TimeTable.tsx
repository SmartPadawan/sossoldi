import { copy } from '../../copy/it'
import { formatCents } from '../../lib/money'
import { bucketTitle, type Bucket } from '../aggregate'
import type { Granularity } from '../periods'
import styles from './charts.module.css'

/** The values behind a time chart, as a plain table. */
export function TimeTable({ buckets, granularity }: { buckets: Bucket[]; granularity: Granularity }) {
  return (
    <details className={styles.table}>
      <summary>{copy.analysis.table}</summary>
      <table>
        <thead>
          <tr>
            <th scope="col">{copy.analysis.tableWhen}</th>
            <th scope="col">{copy.analysis.tableAmount}</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.from}>
              <th scope="row">{bucketTitle(b, granularity)}</th>
              <td className="amount">{formatCents(b.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}
