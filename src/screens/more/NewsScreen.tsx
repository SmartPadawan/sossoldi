import { ArrowSquareOutIcon, SparkleIcon } from '@phosphor-icons/react'
import { copy, fill } from '../../copy/it'
import { formatShortDate } from '../../lib/dates'
import { NEWS, REPOSITORY, type News } from '../../updates/news'
import { useUpdates } from '../../updates/useUpdates'
import styles from './NewsScreen.module.css'
import { SettingsPage } from './SettingsPage'

function Entry({ news }: { news: News }) {
  return (
    <article className={styles.entry}>
      <h3 className={styles.name}>{news.titolo}</h3>
      <p className={styles.muted}>
        {fill(copy.news.version, { numero: news.numero, data: formatShortDate(news.data) })}
      </p>
      <ul className={styles.points}>
        {news.punti.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {news.azione && (
        <p className={styles.todo}>
          <strong>{copy.news.todo}</strong> {news.azione}
        </p>
      )}
    </article>
  )
}

/** Altro › Novità: what this version brought and, on a copy, what a newer one would. */
export function NewsScreen() {
  const updates = useUpdates()
  return (
    <SettingsPage title={copy.news.title}>
      {updates.length > 0 && (
        <section className={`${styles.card} ${styles.available}`} aria-labelledby="news-available">
          <h2 id="news-available" className={styles.heading}>
            <SparkleIcon size={22} weight="fill" aria-hidden="true" />
            {copy.news.available}
          </h2>
          {updates.map((news) => (
            <Entry key={news.numero} news={news} />
          ))}
          <ol className={styles.points}>
            {copy.news.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <a
            className={styles.button}
            href={`https://github.com/${REPOSITORY}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {copy.news.openRepository}
            <ArrowSquareOutIcon size={18} aria-hidden="true" />
          </a>
        </section>
      )}
      <section className={styles.card} aria-labelledby="news-here">
        <h2 id="news-here" className={styles.heading}>
          {copy.news.here}
        </h2>
        {NEWS.map((news) => (
          <Entry key={news.numero} news={news} />
        ))}
      </section>
    </SettingsPage>
  )
}
