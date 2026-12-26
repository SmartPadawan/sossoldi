import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { useAuth } from './auth/auth-context'
import { AppShell } from './components/AppShell'
import { UpdatePrompt } from './components/UpdatePrompt'
import { HomeScreen } from './screens/HomeScreen'
import { LoginScreen } from './screens/LoginScreen'
import { MoreScreen } from './screens/MoreScreen'
import { MovementsScreen } from './screens/MovementsScreen'
import { NotAllowedScreen } from './screens/NotAllowedScreen'
import { ScreenSkeleton } from './components/Skeleton'
import { ErrorBoundary, RouteCrash } from './screens/CrashScreen'
import { SplashScreen } from './screens/SplashScreen'
import { ShortcutLaunch } from './shortcuts/ShortcutLaunch'

// Screens opened less often load on demand (their code is still precached for offline use).
const AnalysisScreen = lazy(() => import('./screens/AnalysisScreen').then((m) => ({ default: m.AnalysisScreen })))
const AnimationsScreen = lazy(() => import('./screens/AnimationsScreen').then((m) => ({ default: m.AnimationsScreen })))
const CategoriesScreen = lazy(() => import('./screens/CategoriesScreen').then((m) => ({ default: m.CategoriesScreen })))
const CarsScreen = lazy(() => import('./screens/CarsScreen').then((m) => ({ default: m.CarsScreen })))
const CarDetailScreen = lazy(() => import('./screens/CarsScreen').then((m) => ({ default: m.CarDetailScreen })))
const EventsScreen = lazy(() => import('./screens/EventsScreen').then((m) => ({ default: m.EventsScreen })))
const EventsArchiveScreen = lazy(() =>
  import('./screens/EventsScreen').then((m) => ({ default: m.EventsArchiveScreen })),
)
const EventDetailScreen = lazy(() =>
  import('./screens/EventsScreen').then((m) => ({ default: m.EventDetailScreen })),
)
const RecurringScreen = lazy(() => import('./screens/RecurringScreen').then((m) => ({ default: m.RecurringScreen })))
const ImportScreen = lazy(() => import('./screens/ImportScreen').then((m) => ({ default: m.ImportScreen })))
const WarrantiesScreen = lazy(() =>
  import('./screens/WarrantiesScreen').then((m) => ({ default: m.WarrantiesScreen })),
)
const ProfileScreen = lazy(() => import('./screens/more/ProfileScreen').then((m) => ({ default: m.ProfileScreen })))
const AppearanceScreen = lazy(() =>
  import('./screens/more/AppearanceScreen').then((m) => ({ default: m.AppearanceScreen })),
)
const SkinScreen = lazy(() => import('./screens/more/SkinScreen').then((m) => ({ default: m.SkinScreen })))
const ImportHistoryScreen = lazy(() =>
  import('./screens/more/ImportHistoryScreen').then((m) => ({ default: m.ImportHistoryScreen })),
)
const YearRecapScreen = lazy(() => import('./screens/YearRecapScreen').then((m) => ({ default: m.YearRecapScreen })))
const ImportRulesScreen = lazy(() =>
  import('./screens/more/ImportRulesScreen').then((m) => ({ default: m.ImportRulesScreen })),
)
const BilancioScreen = lazy(() =>
  import('./screens/more/BilancioScreen').then((m) => ({ default: m.BilancioScreen })),
)
const ShortcutsScreen = lazy(() =>
  import('./screens/more/ShortcutsScreen').then((m) => ({ default: m.ShortcutsScreen })),
)
const BackupScreen = lazy(() => import('./screens/more/BackupScreen').then((m) => ({ default: m.BackupScreen })))
const StatusScreen = lazy(() => import('./screens/more/StatusScreen').then((m) => ({ default: m.StatusScreen })))
const NewsScreen = lazy(() => import('./screens/more/NewsScreen').then((m) => ({ default: m.NewsScreen })))
const ReportsScreen = lazy(() => import('./screens/ReportsScreen').then((m) => ({ default: m.ReportsScreen })))

function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<ScreenSkeleton />}>{children}</Suspense>
}

const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteCrash />,
    children: [
      { index: true, element: <HomeScreen /> },
      { path: 'movimenti', element: <MovementsScreen /> },
      // Android shortcut "Nuova spesa" (manifest): opens the sheet on Home.
      { path: 'nuova', element: <Navigate to="/?spesa=nuova" replace /> },
      // Android shortcuts "Scorciatoia 1/2/3" (manifest): the first shortcuts of the list.
      { path: 'scorciatoia/:n', element: <ShortcutLaunch /> },
      { path: 'analisi', element: <Lazy><AnalysisScreen /></Lazy> },
      { path: 'analisi/anno', element: <Lazy><YearRecapScreen /></Lazy> },
      { path: 'analisi/anno/:year', element: <Lazy><YearRecapScreen /></Lazy> },
      { path: 'altro', element: <MoreScreen /> },
      { path: 'altro/profilo', element: <Lazy><ProfileScreen /></Lazy> },
      { path: 'altro/aspetto', element: <Lazy><AppearanceScreen /></Lazy> },
      { path: 'altro/aspetto/skin', element: <Lazy><SkinScreen /></Lazy> },
      { path: 'altro/aspetto/animazioni', element: <Lazy><AnimationsScreen /></Lazy> },
      { path: 'altro/animazioni', element: <Navigate to="/altro/aspetto/animazioni" replace /> },
      { path: 'altro/backup', element: <Lazy><BackupScreen /></Lazy> },
      { path: 'altro/categorie', element: <Lazy><CategoriesScreen /></Lazy> },
      { path: 'altro/eventi', element: <Lazy><EventsScreen /></Lazy> },
      { path: 'altro/eventi/archivio', element: <Lazy><EventsArchiveScreen /></Lazy> },
      { path: 'altro/eventi/:id', element: <Lazy><EventDetailScreen /></Lazy> },
      { path: 'altro/importa', element: <Lazy><ImportScreen /></Lazy> },
      { path: 'altro/importa/storico', element: <Lazy><ImportHistoryScreen /></Lazy> },
      { path: 'altro/importa/regole', element: <Lazy><ImportRulesScreen /></Lazy> },
      { path: 'altro/auto', element: <Lazy><CarsScreen /></Lazy> },
      { path: 'altro/auto/:id', element: <Lazy><CarDetailScreen /></Lazy> },
      { path: 'altro/garanzie', element: <Lazy><WarrantiesScreen /></Lazy> },
      { path: 'altro/ricorrenti', element: <Lazy><RecurringScreen /></Lazy> },
      { path: 'altro/bilancio', element: <Lazy><BilancioScreen /></Lazy> },
      { path: 'altro/scorciatoie', element: <Lazy><ShortcutsScreen /></Lazy> },
      { path: 'altro/novita', element: <Lazy><NewsScreen /></Lazy> },
      { path: 'altro/stato', element: <Lazy><StatusScreen /></Lazy> },
      { path: 'altro/report', element: <Lazy><ReportsScreen /></Lazy> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

function Gate() {
  const { state } = useAuth()
  switch (state.status) {
    case 'loading':
      return <SplashScreen />
    case 'signedOut':
      return <LoginScreen />
    case 'notAllowed':
      return <NotAllowedScreen email={state.email} />
    case 'signedIn':
      return <RouterProvider router={router} />
  }
}

export function App() {
  return (
    <ErrorBoundary>
      <Gate />
      <UpdatePrompt />
    </ErrorBoundary>
  )
}
