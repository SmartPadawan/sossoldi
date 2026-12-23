import { CheckIcon, PlusIcon } from '@phosphor-icons/react'
import { useId, useState } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { useToast } from '../components/toast-context'
import { copy } from '../copy/it'
import { useData } from '../data/data-context'
import { createEvent, eventName } from '../data/spendingEvents'
import styles from './EventPicker.module.css'

/** How many events the chips show (newest first; the chosen one always). */
const RECENT_EVENTS = 4

interface EventPickerProps {
  value: string | null
  onChange: (eventId: string | null) => void
}

/** "Nessuno", the latest events and "Nuovo evento" (a name, then Crea). */
export function EventPicker({ value, onChange }: EventPickerProps) {
  const user = useCurrentUser()
  const { events, eventById } = useData()
  const { showToast } = useToast()
  const inputId = useId()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')

  const shown = events.filter((e) => !e.closed).slice(0, RECENT_EVENTS)
  const chosen = value ? eventById.get(value) : undefined
  if (chosen && !shown.includes(chosen)) shown.unshift(chosen)

  function create() {
    if (!eventName(name)) return
    const { id, write } = createEvent(name, user.uid)
    write.catch((error: unknown) => {
      console.warn('Event write rejected', error)
      showToast(copy.expense.rejected, 'error')
    })
    onChange(id)
    setName('')
    setCreating(false)
  }

  return (
    <div className={styles.picker}>
      <div className={styles.chips}>
        <Chip selected={value === null} onClick={() => onChange(null)}>
          {copy.events.none}
        </Chip>
        {shown.map((event) => (
          <Chip key={event.id} selected={event.id === value} onClick={() => onChange(event.id)}>
            {event.name}
          </Chip>
        ))}
        {!creating && (
          <Chip icon={<PlusIcon size={18} aria-hidden="true" />} onClick={() => setCreating(true)}>
            {copy.events.new}
          </Chip>
        )}
      </div>
      {creating && (
        <div className={styles.create}>
          <label htmlFor={inputId} className="visually-hidden">
            {copy.events.nameLabel}
          </label>
          <input
            id={inputId}
            className={styles.input}
            maxLength={40}
            autoComplete="off"
            enterKeyHint="done"
            placeholder={copy.events.namePlaceholder}
            value={name}
            autoFocus
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                create()
              }
              if (event.key === 'Escape') {
                event.stopPropagation()
                setCreating(false)
              }
            }}
          />
          <Button variant="soft" onClick={create} disabled={!eventName(name)}>
            <CheckIcon size={20} aria-hidden="true" />
            {copy.events.create}
          </Button>
        </div>
      )}
    </div>
  )
}
