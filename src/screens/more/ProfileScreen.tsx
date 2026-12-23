import { SignOutIcon, SparkleIcon } from '@phosphor-icons/react'
import { useId, useState, type CSSProperties } from 'react'
import { useAuth, useCurrentUser } from '../../auth/auth-context'
import { CATEGORY_COLORS, categoryColor } from '../../categories/palette'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { useToast } from '../../components/toast-context'
import { copy, fill } from '../../copy/it'
import { useData } from '../../data/data-context'
import { updateProfile } from '../../data/profile'
import type { Member } from '../../data/types'
import styles from '../MoreScreen.module.css'
import { SettingsPage } from './SettingsPage'

function ProfileForm({ me }: { me: Member }) {
  const user = useCurrentUser()
  const { showToast } = useToast()
  const { refreshMembers, members } = useData()
  const nameId = useId()
  const [name, setName] = useState(me.displayName)
  const [color, setColor] = useState(me.avatarColor)

  const changed = name.trim() !== me.displayName || color !== me.avatarColor
  const valid = name.trim().length > 0

  return (
    <form
      className={styles.profile}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || !changed) return
        updateProfile(user.uid, {
          displayName: name,
          avatarColor: color,
        }).catch(() => showToast(copy.expense.rejected, 'error'))
        refreshMembers()
        showToast(copy.more.profileSaved, 'success')
      }}
    >
      <div className={styles.nameRow}>
        <Avatar
          member={{
            ...me,
            displayName: name || me.displayName,
            avatarColor: color,
          }}
          size={48}
          others={[...members.values()]}
        />
        <label htmlFor={nameId} className={styles.nameField}>
          <span className={styles.label}>{copy.more.displayName}</span>
          <input id={nameId} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
        </label>
      </div>
      <fieldset className={styles.colors}>
        <legend className={styles.label}>{copy.more.avatarColor}</legend>
        {CATEGORY_COLORS.map((c) => (
          <button
            key={c.key}
            type="button"
            className={styles.swatch}
            style={{ '--cat': categoryColor(c.key) } as CSSProperties}
            aria-pressed={color === c.key}
            aria-label={c.label}
            onClick={() => setColor(c.key)}
          />
        ))}
      </fieldset>
      <Button type="submit" variant="soft" disabled={!valid || !changed}>
        {copy.more.saveProfile}
      </Button>
    </form>
  )
}

/** Altro › Profilo: name, color, the easter egg, sign out. */
export function ProfileScreen() {
  const user = useCurrentUser()
  const { signOut } = useAuth()
  const { me } = useData()

  return (
    <SettingsPage title={copy.more.profile}>
      <section className={styles.card} aria-label={copy.more.profile}>
        {me && <ProfileForm key={me.uid} me={me} />}
      </section>

      <section className={styles.card} aria-labelledby="profile-secret">
        <h2 id="profile-secret" className={styles.heading}>
          <SparkleIcon size={20} weight="duotone" aria-hidden="true" /> {copy.more.secret}
        </h2>
        {me?.easterEggFound ? (
          <>
            <p className={styles.secret}>{copy.app.secretSubtitle}</p>
            <p className={styles.muted}>{copy.more.secretFound}</p>
          </>
        ) : (
          <p className={styles.muted}>{copy.more.secretHidden}</p>
        )}
      </section>

      <section className={styles.card} aria-labelledby="profile-account">
        <h2 id="profile-account" className={styles.heading}>
          {copy.more.account}
        </h2>
        <p className={styles.muted}>{fill(copy.more.signedInAs, { email: user.email ?? '' })}</p>
        <Button variant="soft" block onClick={() => void signOut()}>
          <SignOutIcon size={22} aria-hidden="true" />
          {copy.more.signOut}
        </Button>
      </section>
    </SettingsPage>
  )
}
