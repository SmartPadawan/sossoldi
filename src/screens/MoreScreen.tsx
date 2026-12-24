import {
  CalendarStarIcon,
  CarProfileIcon,
  CaretRightIcon,
  ClockClockwiseIcon,
  ClockCounterClockwiseIcon,
  FileArrowUpIcon,
  GoogleDriveLogoIcon,
  HeartbeatIcon,
  LightningIcon,
  ListChecksIcon,
  PaletteIcon,
  RepeatIcon,
  ScalesIcon,
  ShieldCheckIcon,
  SparkleIcon,
  SquaresFourIcon,
} from '@phosphor-icons/react'
import { Link } from 'react-router'
import { useCurrentUser } from '../auth/auth-context'
import { Avatar } from '../components/Avatar'
import { Screen } from '../components/Screen'
import { copy, fill } from '../copy/it'
import { photosEnabled } from '../firebase/config'
import { useData } from '../data/data-context'
import { VERSION } from '../updates/news'
import { useUpdates } from '../updates/useUpdates'
import { MenuGroup, type MenuItem } from './more/MenuGroup'
import styles from './MoreScreen.module.css'

const NEWS_PATH = '/altro/novita'

/**
 * Altro, grouped by what you do there. A new feature adds one item to the
 * group it belongs to (or a new group), not a new card on this page.
 */
const GROUPS: { title: string; items: MenuItem[] }[] = [
  {
    title: copy.more.groupExpenses,
    items: [
      {
        to: '/altro/categorie',
        icon: SquaresFourIcon,
        title: copy.more.categories,
        hint: copy.more.categoriesHint,
      },
      {
        to: '/altro/scorciatoie',
        icon: LightningIcon,
        title: copy.shortcuts.title,
        hint: copy.shortcuts.menuHint,
      },
      {
        to: '/altro/ricorrenti',
        icon: RepeatIcon,
        title: copy.more.recurring,
        hint: copy.more.recurringHint,
      },
      {
        to: '/altro/eventi',
        icon: CalendarStarIcon,
        title: copy.events.title,
        hint: copy.events.menuHint,
      },
      {
        to: '/altro/auto',
        icon: CarProfileIcon,
        title: copy.cars.title,
        hint: copy.cars.menuHint,
      },
      {
        to: '/altro/garanzie',
        icon: ShieldCheckIcon,
        title: copy.warranties.title,
        hint: photosEnabled ? copy.warranties.menuHint : copy.warranties.menuHintNoPhotos,
      },
      {
        to: '/altro/bilancio',
        icon: ScalesIcon,
        title: copy.bilancio.title,
        hint: copy.bilancio.menuHint,
      },
    ],
  },
  {
    title: copy.more.groupData,
    items: [
      {
        to: '/altro/importa',
        icon: FileArrowUpIcon,
        title: copy.bankImport.title,
        hint: copy.bankImport.menuHint,
      },
      {
        to: '/altro/importa/storico',
        icon: ClockClockwiseIcon,
        title: copy.importHistory.title,
        hint: copy.importHistory.menuHint,
      },
      {
        to: '/altro/importa/regole',
        icon: ListChecksIcon,
        title: copy.importRules.title,
        hint: copy.importRules.menuHint,
      },
      {
        to: '/altro/report',
        icon: GoogleDriveLogoIcon,
        title: copy.more.reports,
        hint: copy.more.reportsHint,
      },
      {
        to: '/altro/backup',
        icon: ClockCounterClockwiseIcon,
        title: copy.more.backup,
        hint: copy.more.backupMenuHint,
      },
    ],
  },
  {
    title: copy.more.groupApp,
    items: [
      {
        to: '/altro/aspetto',
        icon: PaletteIcon,
        title: copy.more.appearance,
        hint: copy.more.appearanceHint,
      },
      {
        to: NEWS_PATH,
        icon: SparkleIcon,
        title: copy.news.title,
        hint: copy.news.menuHint,
      },
      {
        to: '/altro/stato',
        icon: HeartbeatIcon,
        title: copy.status.title,
        hint: copy.status.menuHint,
      },
    ],
  },
]

export function MoreScreen() {
  const user = useCurrentUser()
  const { me, members } = useData()
  const updates = useUpdates()

  return (
    <Screen title={copy.more.title}>
      <Link to="/altro/profilo" className={`${styles.card} ${styles.profileLink}`}>
        <Avatar member={me ?? undefined} size={52} others={[...members.values()]} />
        <span className={styles.menuText}>
          <strong>{me?.displayName ?? copy.more.profile}</strong>
          <span className={styles.muted}>{user.email}</span>
        </span>
        <span className={styles.profileAction}>
          {copy.more.profile}
          <CaretRightIcon size={18} aria-hidden="true" />
        </span>
      </Link>

      {GROUPS.map((group) => (
        <MenuGroup key={group.title} title={group.title} items={group.items.map((item) => (item.to === NEWS_PATH && updates.length > 0 ? { ...item, hint: copy.news.menuHintUpdate } : item))} />
      ))}

      <footer className={styles.about}>
        <img src="/brand/logo-mark.svg" alt="" width={40} height={40} />
        <p>
          <strong>{copy.app.name}</strong>
          <span className={styles.muted}>{fill(copy.more.version, { versione: VERSION })}</span>
        </p>
      </footer>
    </Screen>
  )
}
