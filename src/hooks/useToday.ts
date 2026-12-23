import { useEffect, useState } from 'react'
import { todayRome, type Ymd } from '../lib/dates'

/** Today's date in Rome, updated when the day changes (checked every minute and on focus). */
export function useToday(): Ymd {
  const [today, setToday] = useState(todayRome)
  useEffect(() => {
    const check = () => setToday(todayRome())
    const timer = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}
