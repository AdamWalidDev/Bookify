import type { Booking, Resource } from './workspace'

// The API accepts local datetime-local values. Do calendar arithmetic on
// wall times, keeping the date stable across DST and time zone boundaries.
export function localStamp(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export const today = () => localStamp(new Date()).slice(0, 10)
export const plusDays = (date: string, n: number) =>
  new Date(Date.parse(date + 'T12:00Z') + n * 86400000).toISOString().slice(0, 10)
export const dayText = (
  date: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
) => new Date(date + 'T12:00Z').toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })
export const friendlyDate = (date: string) => {
  const name =
    date === today()
      ? 'Today'
      : date === plusDays(today(), 1)
        ? 'Tomorrow'
        : dayText(date, { weekday: 'short' })
  return `${name}, ${dayText(date, { month: 'short', day: 'numeric' })}`
}
export const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
export const minutes = (stamp: string) => Number(stamp.slice(11, 13)) * 60 + Number(stamp.slice(14, 16))
export function slot(day: string, start: number, duration: number) {
  const end = start + duration
  return {
    startDate: day + 'T' + clock(start),
    endDate: plusDays(day, Math.floor(end / 1440)) + 'T' + clock(end % 1440),
  }
}
export const active = (b: Booking) => b.status === 'Confirmed' || b.status === 'Pending'
export const inDay = (b: Booking, day: string) =>
  b.startDate < plusDays(day, 1) + 'T00:00' && b.endDate > day + 'T00:00:00'
export const period = (b: Booking) => {
  const start = b.startDate.slice(0, 10),
    end = b.endDate.slice(0, 10)
  return `${dayText(start)} · ${b.startDate.slice(11, 16)}–${start === end ? '' : dayText(end) + ' · '}${b.endDate.slice(11, 16)}`
}
export const durations = [
  [30, '30 min'],
  [60, '1 hour'],
  [90, '90 min'],
  [120, '2 hours'],
  [180, '3 hours'],
] as const
export const times = (duration: number) =>
  Array.from({ length: 20 }, (_, i) => 480 + i * 30).filter((t) => t + duration <= 1080)

export function freeSlots(
  room: Resource,
  bookings: Booking[],
  day: string,
  duration: number,
  now: string,
  exclude?: number,
) {
  if (!room.isAvailable || day < now.slice(0, 10)) return []
  const busy = bookings.filter(
    (b) => b.resourceId === room.id && b.id !== exclude && active(b) && inDay(b, day),
  )
  return times(duration).filter((t) => {
    const start = day + 'T' + clock(t)
    const end = day + 'T' + clock(t + duration)
    return start > now && !busy.some((b) => b.startDate < end && b.endDate > start + ':00')
  })
}

export function displaySlots(free: number[], duration: number, preferred?: number) {
  if (preferred !== undefined && free.includes(preferred))
    return [preferred, ...free.filter((t) => t !== preferred)].slice(0, 3)
  const later = free.filter((t) => t >= 540)
  const picks: number[] = []
  for (const t of later.length >= 3 ? later : free) {
    if (!picks.length || t >= picks[picks.length - 1] + Math.max(duration, 60)) picks.push(t)
    if (picks.length === 3) break
  }
  for (const t of free) if (picks.length < 3 && !picks.includes(t)) picks.push(t)
  return picks.sort((a, b) => a - b)
}
