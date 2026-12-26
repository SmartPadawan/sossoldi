import { CheckIcon, EyedropperIcon, PaletteIcon, PlusIcon } from '@phosphor-icons/react'
import { useEffect, type CSSProperties } from 'react'
import { Button } from '../../components/Button'
import { copy, fill } from '../../copy/it'
import { buildColors, contrast } from '../../theme/palette'
import { colorsOf, setSkin, setSkinColors, useSkin, type SkinChoice } from '../../theme/skin'
import { ACCENT_COLORS, BASE_COLORS, onlyTheme, skinOf, SKINS, type SkinId } from '../../theme/skins'
import { loadFonts, useTheme } from '../../theme/theme'
import more from '../MoreScreen.module.css'
import { SettingsPage } from './SettingsPage'
import styles from './SkinScreen.module.css'

/** A bit of Home drawn with the skin's own colors, fonts and shapes. */
function Preview({ id, choice }: { id: SkinId; choice: SkinChoice }) {
  const current = useTheme()
  const theme = onlyTheme(skinOf(id)) ?? current
  // As it comes, "classica" has its colors in tokens.css.
  const plain = id === 'classica' && !choice.colors.classica
  const colors = plain ? undefined : (buildColors(skinOf(id), colorsOf(choice, id), theme) as CSSProperties)
  return (
    <span data-skin={id} className={styles.preview} style={colors} aria-hidden="true">
      <span className={styles.sample}>
        <span className={styles.sampleLabel}>{copy.skins.sampleLabel}</span>
        <span className={`${styles.sampleAmount} amount`}>{copy.skins.sampleAmount}</span>
        <span className={styles.meter} />
      </span>
      <span className={styles.sampleButton}>
        <PlusIcon size={18} weight="bold" />
      </span>
    </span>
  )
}

const GROUPS = [
  { title: copy.skins.groups.both, only: null },
  { title: copy.skins.groups.dark, only: 'dark' },
  { title: copy.skins.groups.light, only: 'light' },
] as const

interface ColorFieldProps {
  name: 'base' | 'accent'
  label: string
  hint: string
  value: string
  own: string
  colors: Record<string, string>
  onChange: (hex: string) => void
}

function ColorField({ name, label, hint, value, own, colors, onChange }: ColorFieldProps) {
  const names = copy.skins.colorNames as Record<string, string>
  const options = [
    { hex: own, label: copy.skins.original },
    ...Object.entries(colors)
      .filter(([, hex]) => hex !== own)
      .map(([key, hex]) => ({ hex, label: names[key] })),
  ]
  const custom = !options.some((o) => o.hex === value)
  const mark = (hex: string) => (contrast(hex, '#ffffff') >= 3 ? '#ffffff' : '#000000')
  return (
    <fieldset className={more.colors}>
      <legend className={styles.legend}>
        <strong>{label}</strong>
        <span className={more.muted}>{hint}</span>
      </legend>
      {options.map((option) => (
        <label
          key={option.hex}
          title={option.label}
          className={styles.swatch}
          style={{ background: option.hex, color: mark(option.hex) }}
        >
          <input
            type="radio"
            name={`skin-${name}`}
            aria-label={option.label}
            checked={option.hex === value}
            onChange={() => onChange(option.hex)}
          />
          {option.hex === value && <CheckIcon size={20} weight="bold" aria-hidden="true" />}
        </label>
      ))}
      <label
        title={copy.skins.custom}
        className={`${styles.swatch} ${custom ? '' : styles.customEmpty}`}
        style={custom ? { background: value, color: mark(value) } : undefined}
      >
        <input
          type="color"
          aria-label={`${label}: ${copy.skins.custom}`}
          value={value}
          onChange={(event) => onChange(event.target.value.toLowerCase())}
        />
        <EyedropperIcon size={20} weight="bold" aria-hidden="true" />
      </label>
    </fieldset>
  )
}

/** Altro › Aspetto › Skin: the look of the app on this phone, and its two colors. */
export function SkinScreen() {
  const choice = useSkin()
  const current = skinOf(choice.skin)
  const colors = colorsOf(choice, current.id)
  const names = copy.skins.names

  // The names and the numbers in the previews are written with each skin's fonts.
  useEffect(() => {
    for (const { fonts } of SKINS) if (fonts) loadFonts(fonts)
  }, [])

  return (
    <SettingsPage
      title={copy.skins.title}
      intro={copy.skins.intro}
      back={{ to: '/altro/aspetto', label: copy.more.appearance }}
    >
      <Button
        variant="soft"
        onClick={() => document.getElementById('skin-colors-title')?.scrollIntoView({ block: 'start' })}
      >
        <PaletteIcon size={20} weight="bold" aria-hidden="true" />
        {fill(copy.skins.toColors, { nome: names[current.id] })}
      </Button>

      {GROUPS.map(({ title, only }) => (
        <fieldset key={title} className={styles.skins}>
          <legend className={styles.group}>{title}</legend>
          {SKINS.filter((skin) => onlyTheme(skin) === only).map(({ id }) => (
            <label key={id} className={`${styles.skin} ${id === 'classica' ? styles.wide : ''}`}>
              <input
                type="radio"
                name="skin"
                value={id}
                checked={id === current.id}
                onChange={() => setSkin(id)}
                aria-describedby={`skin-hint-${id}`}
                aria-label={names[id]}
              />
              <Preview id={id} choice={choice} />
              <span className={styles.name}>
                <strong>{names[id]}</strong>
                {id === current.id && <CheckIcon size={18} weight="bold" aria-hidden="true" />}
              </span>
              <span id={`skin-hint-${id}`} className={styles.hint}>
                {copy.skins.hints[id]}
              </span>
            </label>
          ))}
        </fieldset>
      ))}

      <section className={more.card} aria-labelledby="skin-colors-title">
        <h2 id="skin-colors-title" className={`${more.heading} ${styles.colorsTitle}`}>
          {fill(copy.skins.colorsOf, { nome: names[current.id] })}
        </h2>
        <ColorField
          name="base"
          label={copy.skins.base}
          hint={copy.skins.baseHint}
          value={colors.base}
          own={current.base}
          colors={BASE_COLORS}
          onChange={(base) => setSkinColors(current.id, { ...colors, base })}
        />
        <ColorField
          name="accent"
          label={copy.skins.accent}
          hint={copy.skins.accentHint}
          value={colors.accent}
          own={current.accent}
          colors={ACCENT_COLORS}
          onChange={(accent) => setSkinColors(current.id, { ...colors, accent })}
        />
        <p className={more.muted}>{copy.skins.note}</p>
        {choice.colors[current.id] && (
          <Button variant="soft" onClick={() => setSkinColors(current.id, null)}>
            {copy.skins.reset}
          </Button>
        )}
      </section>
    </SettingsPage>
  )
}
