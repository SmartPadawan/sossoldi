import { FilmStripIcon, PaletteIcon } from '@phosphor-icons/react'
import { Switch } from '../../components/Switch'
import { copy, fill } from '../../copy/it'
import { usePreference } from '../../hooks/usePreference'
import { useSkin } from '../../theme/skin'
import { onlyTheme, skinOf } from '../../theme/skins'
import { setThemeChoice, useThemeChoice, type ThemeChoice } from '../../theme/theme'
import styles from '../MoreScreen.module.css'
import { MenuGroup } from './MenuGroup'
import { SettingsPage } from './SettingsPage'

/** Altro › Aspetto: theme, skin and home view stay on this phone; animations are shared. */
export function AppearanceScreen() {
  const [showSplit, setShowSplit] = usePreference('showSplitByMember')
  const theme = useThemeChoice()
  const { skin } = useSkin()
  const only = onlyTheme(skinOf(skin))
  const themes: { value: ThemeChoice; label: string }[] = [
    { value: 'light', label: copy.more.themeLight },
    { value: 'dark', label: copy.more.themeDark },
    { value: 'system', label: copy.more.themeSystem },
  ]
  return (
    <SettingsPage title={copy.more.appearance}>
      <section className={styles.card} aria-labelledby="appearance-theme">
        <fieldset className={styles.themeField}>
          <legend id="appearance-theme" className={styles.themeLegend}>
            {copy.more.theme}
          </legend>
          <div className={styles.segmented}>
            {themes.map(({ value, label }) => (
              <label key={value} className={`${styles.segment} ${theme === value ? styles.segmentOn : ''}`}>
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={theme === value}
                  onChange={() => setThemeChoice(value)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <p className={styles.muted}>
          {only
            ? fill(only === 'dark' ? copy.skins.onlyDark : copy.skins.onlyLight, { nome: copy.skins.names[skin] })
            : copy.more.phoneOnly}
        </p>
      </section>

      <MenuGroup
        items={[
          {
            to: '/altro/aspetto/skin',
            icon: PaletteIcon,
            title: copy.more.skin,
            hint: fill(copy.more.skinHint, { nome: copy.skins.names[skin] }),
          },
          {
            to: '/altro/aspetto/animazioni',
            icon: FilmStripIcon,
            title: copy.more.animations,
            hint: copy.more.animationsHint,
          },
        ]}
      />

      <section className={styles.card} aria-labelledby="appearance-home">
        <h2 id="appearance-home" className={styles.heading}>
          {copy.more.homeView}
        </h2>
        <Switch
          label={copy.more.showSplit}
          hint={copy.more.showSplitHint}
          checked={showSplit}
          onChange={setShowSplit}
        />
      </section>
    </SettingsPage>
  )
}
