import { MotionConfig } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router'
import { copy, fill } from '../copy/it'
import { CelebrationProvider } from '../celebrations/CelebrationProvider'
import { DataProvider } from '../data/DataProvider'
import { useLaunchQueue } from '../hooks/useLaunchQueue'
import { useSharedPhoto } from '../sheet/useSharedPhoto'
import { OutboxChecker } from '../outbox/OutboxChecker'
import { ReceiptUploader } from '../receipts/ReceiptUploader'
import { RecurringGenerator } from '../recurring/RecurringGenerator'
import { ExpenseSheet } from '../sheet/ExpenseSheet'
import { OpenExpenseContext, useExpenseSheet } from '../sheet/useExpenseSheet'
import { BottomNav } from './BottomNav'
import { OfflineBanner } from './OfflineBanner'
import { ToastProvider } from './ToastProvider'
import styles from './AppShell.module.css'

const TITLES: Record<string, string> = {
  '/': copy.nav.home,
  '/movimenti': copy.nav.movements,
  '/analisi': copy.nav.analysis,
  '/analisi/anno': copy.yearRecap.menu,
  '/altro': copy.nav.more,
  '/altro/categorie': copy.categories.title,
  '/altro/ricorrenti': copy.recurring.title,
  '/altro/scorciatoie': copy.shortcuts.title,
  '/altro/bilancio': copy.bilancio.title,
  '/altro/eventi': copy.events.title,
  '/altro/eventi/archivio': copy.events.archiveTitle,
  '/altro/auto': copy.cars.title,
  '/altro/profilo': copy.more.profile,
  '/altro/novita': copy.news.title,
  '/altro/stato': copy.status.title,
  '/altro/aspetto': copy.more.appearance,
  '/altro/aspetto/skin': copy.skins.title,
  '/altro/aspetto/animazioni': copy.animations.title,
  '/altro/backup': copy.more.backup,
  '/altro/importa': copy.bankImport.title,
  '/altro/importa/storico': copy.importHistory.title,
  '/altro/importa/regole': copy.importRules.title,
  '/altro/garanzie': copy.warranties.title,
  '/altro/report': copy.reportsScreen.title,
}

/** Page title per screen (read by screen readers on navigation). */
function PageTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    const screen = TITLES[pathname.replace(/^(\/analisi\/anno)\/.*/, '$1')]
    document.title = screen ? fill(copy.pageTitle, { schermata: screen }) : copy.app.name
  }, [pathname])
  return null
}

function LaunchQueueHandler() {
  useLaunchQueue()
  useSharedPhoto()
  return null
}

/** Follows the URL for the rows of every list, which would otherwise redraw each time a sheet opens. */
function OpenExpense({ children }: { children: ReactNode }) {
  const { open } = useExpenseSheet()
  return <OpenExpenseContext.Provider value={open}>{children}</OpenExpenseContext.Provider>
}

export function AppShell() {
  return (
    <MotionConfig reducedMotion="user">
      <DataProvider>
        <ToastProvider>
          <CelebrationProvider>
            <OpenExpense>
              <div className={styles.shell}>
                <OfflineBanner />
                <Outlet />
                <BottomNav />
                <ExpenseSheet />
                <PageTitle />
                <LaunchQueueHandler />
                <OutboxChecker />
                <ReceiptUploader />
                <RecurringGenerator />
              </div>
            </OpenExpense>
          </CelebrationProvider>
        </ToastProvider>
      </DataProvider>
    </MotionConfig>
  )
}
