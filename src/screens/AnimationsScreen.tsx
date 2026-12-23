import { CaretLeftIcon } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { AnimationPlayer } from '../animations/AnimationPlayer'
import { ANIMATIONS, DEFAULT_ANIMATION, type AnimationEntry } from '../animations/manifest'
import { useCurrentUser } from '../auth/auth-context'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Button } from '../components/Button'
import { Screen } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { setCategoryAnimation } from '../data/categories'
import { useData } from '../data/data-context'
import type { Category } from '../data/types'
import { useUrlOverlay } from '../hooks/useUrlOverlay'
import styles from './AnimationsScreen.module.css'

function Preview({ animation }: { animation: AnimationEntry }) {
  const [round, setRound] = useState(0)
  return (
    <button
      type="button"
      className={styles.preview}
      onClick={() => setRound((r) => r + 1)}
      aria-label={fill(copy.animations.replay, { nome: animation.label })}
    >
      <AnimationPlayer key={round} animation={animation} size={120} />
    </button>
  )
}

function AssignSheet({ animation, onClose }: { animation: AnimationEntry; onClose: () => void }) {
  const user = useCurrentUser()
  const { mainCategories, subcategoriesOf } = useData()
  const { showToast } = useToast()
  // Ticked/unticked right away, before the category listener catches up.
  const [overrides, setOverrides] = useState<Record<string, boolean>>({})

  function toggle(category: Category, checked: boolean) {
    setOverrides((current) => ({ ...current, [category.id]: checked }))
    setCategoryAnimation(category.id, checked ? animation.key : null, user.uid).catch(() => {
      setOverrides((current) => ({ ...current, [category.id]: !checked }))
      showToast(copy.expense.rejected, 'error')
    })
  }

  const row = (category: Category, sub: boolean) => (
    <li key={category.id} className={sub ? styles.subRow : undefined}>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={overrides[category.id] ?? category.animationKey === animation.key}
          onChange={(event) => toggle(category, event.target.checked)}
        />
        <CategoryIcon icon={category.icon} color={category.color} size={sub ? 28 : 36} />
        <span>{category.name}</span>
      </label>
    </li>
  )

  return (
    <Sheet
      title={fill(copy.animations.assignTitle, { nome: animation.label })}
      closeLabel={copy.expense.close}
      onClose={onClose}
      footer={
        <Button block onClick={onClose}>
          {copy.animations.done}
        </Button>
      }
    >
      <p className={styles.hint}>{copy.animations.assignHint}</p>
      <ul className={styles.list}>
        {mainCategories.map((main) => [row(main, false), ...subcategoriesOf(main.id).map((sub) => row(sub, true))])}
      </ul>
    </Sheet>
  )
}

export function AnimationsScreen() {
  const { categories } = useData()
  const assign = useUrlOverlay('associa')
  const assigning = ANIMATIONS.find((a) => a.key === assign.current && a.key !== DEFAULT_ANIMATION)

  return (
    <Screen>
      <Link to="/altro/aspetto" className={styles.back}>
        <CaretLeftIcon size={20} aria-hidden="true" />
        {copy.more.appearance}
      </Link>
      <h1 className={styles.title}>{copy.animations.title}</h1>
      <p className={styles.intro}>{copy.animations.intro}</p>

      <ul className={styles.cards}>
        {ANIMATIONS.map((animation) => {
          const users = categories.filter((c) => c.animationKey === animation.key).map((c) => c.name)
          const isDefault = animation.key === DEFAULT_ANIMATION
          return (
            <li key={animation.key} className={styles.card}>
              <Preview animation={animation} />
              <div className={styles.info}>
                <h2 className={styles.name}>{animation.label}</h2>
                <p className={styles.usage}>
                  {isDefault
                    ? copy.animations.usedByDefault
                    : users.length > 0
                      ? fill(copy.animations.usedBy, { categorie: users.join(', ') })
                      : copy.animations.unused}
                </p>
                {!isDefault && (
                  <Button variant="soft" onClick={() => assign.open(animation.key)}>
                    {copy.animations.assign}
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <AnimatePresence>
        {assigning && <AssignSheet key={assigning.key} animation={assigning} onClose={assign.close} />}
      </AnimatePresence>
    </Screen>
  )
}
