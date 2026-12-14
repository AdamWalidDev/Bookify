import { useState, type SubmitEvent } from 'react'
import { useBookingAvailability } from './useBookingAvailability'
import { clock, durations, freeSlots, localStamp, minutes, plusDays, slot, today } from './time'
import type { EditorProps, Panel, Slot } from './workspace'
import { Photo } from './UI'

type Props = EditorProps & Extract<Panel, { kind: 'reserve' }>
const presets = [
  [1, 9, 11],
  [2, 14, 16],
  [3, 10, 13],
]

export default function BookingForm({
  space,
  customer,
  booking,
  slot: initial,
  day,
  resources,
  customers,
  bookings,
  open,
  save,
  busy,
  error,
  close,
}: Props) {
  const available = resources.filter((r) => r.isAvailable)
  const [resourceId, setResource] = useState(
    String(booking?.resourceId ?? space?.id ?? (customer ? available[0]?.id : undefined) ?? ''),
  )
  const [customerId, setCustomer] = useState(String(booking?.customerId ?? customer?.id ?? ''))
  const room = resources.find((r) => r.id === Number(resourceId))
  const [range, setRange] = useState<Slot>(() => {
    if (booking) return { startDate: booking.startDate.slice(0, 16), endDate: booking.endDate.slice(0, 16) }
    if (initial) return initial
    if (!room) return { startDate: '', endDate: '' }
    let date = day < today() ? plusDays(today(), 1) : day
    let free = freeSlots(room, bookings, date, 60, localStamp(new Date()))
    if (!free.length && date === today()) {
      date = plusDays(date, 1)
      free = freeSlots(room, bookings, date, 60, localStamp(new Date()))
    }
    return slot(date, free.find((t) => t >= 540) ?? free[0] ?? 540, 60)
  })
  const { startDate, endDate } = range
  const availability = useBookingAvailability({
    ...range,
    resourceId,
    excludeBookingId: booking?.id,
    revision: 0,
    enabled: true,
  })
  const startDay = startDate.slice(0, 10)
  const length = (Date.parse(endDate + 'Z') - Date.parse(startDate + 'Z')) / 60000
  const alternative =
    room && availability.status === 'unavailable' && length > 0
      ? freeSlots(room, bookings, startDay, length, localStamp(new Date()), booking?.id).find(
          (t) => t > minutes(startDate),
        )
      : undefined

  if (!booking && (!customers.length || !available.length)) {
    const need = !customers.length ? 'customer' : 'space'
    return (
      <div className="body">
        <p>
          {need === 'space'
            ? 'Add a space or take an existing one out of maintenance first.'
            : 'Add a customer first.'}
        </p>
        <button
          className="primary"
          onClick={() => open(need === 'space' ? { kind: 'edit-space' } : { kind: 'edit-customer' })}
        >
          Add {need}
        </button>
      </div>
    )
  }

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || availability.status !== 'available') return
    if (new Date(startDate) <= new Date()) {
      availability.retry()
      return
    }
    const saved = await save(
      booking
        ? {
            path: 'bookings/' + booking.id,
            method: 'PUT',
            body: { ...range, status: booking.status },
            day: startDay,
            message: 'Booking updated.',
          }
        : {
            path: 'bookings',
            method: 'POST',
            body: { ...range, customerId: Number(customerId), resourceId: Number(resourceId) },
            day: startDay,
            message: 'Booking created · Pending confirmation',
          },
    )
    // If another user booked this time after the last check, recheck the draft.
    if (!saved) availability.retry()
  }

  return (
    <form
      id="reserve"
      className="body fields"
      aria-label={booking ? 'Edit booking' : 'New reservation'}
      onSubmit={submit}
    >
      {room && (
        <div className="selected-photo">
          <Photo name={room.name} />
        </div>
      )}
      <label>
        Space
        <select
          className="booking-select"
          value={resourceId}
          onChange={(e) => setResource(e.target.value)}
          required
          disabled={!!booking || busy}
        >
          <option value="">Choose a space</option>
          {resources.map((r) => (
            <option key={r.id} value={r.id} disabled={!r.isAvailable}>
              {r.name} · {r.isAvailable ? r.capacity + ' seats' : 'Maintenance'}
            </option>
          ))}
        </select>
      </label>
      <label>
        Customer
        <select
          className="booking-select"
          value={customerId}
          onChange={(e) => setCustomer(e.target.value)}
          required
          disabled={!!booking || busy}
        >
          <option value="">Choose a customer</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.email}
            </option>
          ))}
        </select>
      </label>
      <label>
        Starts
        <input
          type="datetime-local"
          value={startDate}
          required
          disabled={busy}
          onChange={(e) => setRange({ ...range, startDate: e.target.value })}
        />
      </label>
      <label>
        Ends
        <input
          type="datetime-local"
          value={endDate}
          required
          disabled={busy}
          onChange={(e) => setRange({ ...range, endDate: e.target.value })}
        />
      </label>
      <div className="quick">
        {durations.slice(0, 4).map(([m, label]) => (
          <button
            type="button"
            className="plain compact"
            key={m}
            disabled={!startDate || busy}
            aria-pressed={length === m}
            onClick={() => setRange(slot(startDay, minutes(startDate), m))}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        className={
          'feedback ' + (['error', 'invalid', 'unavailable'].includes(availability.status) ? 'bad' : '')
        }
      >
        <span role="status" aria-label={booking ? 'Booking edit availability' : 'Reservation availability'}>
          {availability.message}
        </span>
        {availability.status === 'error' && (
          <button type="button" onClick={availability.retry}>
            Try again
          </button>
        )}
        {alternative !== undefined && (
          <button type="button" onClick={() => setRange(slot(startDay, alternative, length))}>
            Try {clock(alternative)}
          </button>
        )}
      </div>
      <div className="presets">
        <span>Quick times</span>
        {presets.map(([n, a, z]) => (
          <button
            type="button"
            key={n}
            className="text-button"
            disabled={busy}
            onClick={() => setRange(slot(plusDays(today(), n), a * 60, (z - a) * 60))}
          >
            {n === 1 ? 'Tomorrow' : '+' + n + ' days'} {clock(a * 60)}–{clock(z * 60)}
          </button>
        ))}
      </div>
      {!booking && (
        <span className="note">New bookings start as Pending. Open the booking to confirm it.</span>
      )}
      {error && (
        <div className="feedback bad" role="alert">
          {error}
        </div>
      )}
      <div className="form-end">
        <button type="button" className="plain" onClick={close} disabled={busy}>
          Cancel
        </button>
        <button className="primary" disabled={busy || !customerId || availability.status !== 'available'}>
          {busy ? 'Saving…' : booking ? 'Save changes' : 'Create booking'}
        </button>
      </div>
    </form>
  )
}
