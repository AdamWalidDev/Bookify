import { useState, type CSSProperties } from 'react'
import { ChartGantt, ChevronLeft, ChevronRight, List, Plus, Wrench } from 'lucide-react'
import { active, clock, dayText, inDay, minutes, period, plusDays, slot, today } from './time'
import type { Workspace } from './workspace'
import { DatePicker, IconButton, Photo } from './UI'
import { BookingList } from './Directory'

type Props = Workspace & { now: string }

export default function Schedule(props: Props) {
  const { day, setDay, bookings, open } = props
  const [timeline, setTimeline] = useState(() => !window.matchMedia('(max-width: 700px)').matches)
  const monday = plusDays(day, -((new Date(day + 'T12:00Z').getUTCDay() + 6) % 7))
  const activeBookings = bookings.filter(active)
  const daily = activeBookings.filter((b) => inDay(b, day))
  return (
    <>
      <div className="weekstrip" role="group" aria-label="Week">
        <IconButton icon={ChevronLeft} label="Previous week" onClick={() => setDay(plusDays(day, -7))} />
        <div>
          {Array.from({ length: 7 }, (_, i) => {
            const date = plusDays(monday, i)
            const n = activeBookings.filter((b) => inDay(b, date)).length
            const caption = n + ' booking' + (n === 1 ? '' : 's')
            return (
              <button
                key={date}
                aria-label={dayText(date) + ', ' + caption}
                aria-pressed={day === date}
                onClick={() => setDay(date)}
              >
                <span>{dayText(date, { weekday: 'short' })}</span>
                <b>{+date.slice(8)}</b>
                <small>{n ? caption : 'Open'}</small>
              </button>
            )
          })}
        </div>
        <IconButton icon={ChevronRight} label="Next week" onClick={() => setDay(plusDays(day, 7))} />
      </div>
      <section className="schedule panel" aria-label="Daily schedule">
        <div className="tools">
          <h2>{day === today() ? 'Today’s schedule' : 'Daily schedule'}</h2>
          <div className="dates">
            <button className="plain compact" onClick={() => setDay(today())}>
              Today
            </button>
            <div className="date-step">
              <IconButton icon={ChevronLeft} label="Previous day" onClick={() => setDay(plusDays(day, -1))} />
              <DatePicker day={day} setDay={setDay} />
              <IconButton icon={ChevronRight} label="Next day" onClick={() => setDay(plusDays(day, 1))} />
            </div>
          </div>
          <div className="switch" role="group" aria-label="Schedule layout">
            <button aria-pressed={timeline} onClick={() => setTimeline(true)}>
              <ChartGantt />
              Timeline
            </button>
            <button aria-pressed={!timeline} onClick={() => setTimeline(false)}>
              <List />
              List
            </button>
          </div>
        </div>
        {timeline ? <Timeline {...props} bookings={daily} /> : <BookingList open={open} bookings={daily} />}
        <div className="schedule-foot">
          <span className="legend">
            <span>
              <i />
              Confirmed
            </span>
            <span>
              <i />
              Pending
            </span>
            <span>
              <i />
              Maintenance
            </span>
          </span>
          <a className="text-button" href="#bookings">
            View all bookings
          </a>
        </div>
      </section>
    </>
  )
}

function Timeline({ resources, bookings, day, open, now }: Props) {
  // Include bookings outside the quick picker hours and clip overnight stays to this day.
  const blocks = bookings.map((b) => ({
    booking: b,
    start: b.startDate.slice(0, 10) === day ? minutes(b.startDate) : 0,
    end: b.endDate.slice(0, 10) === day ? minutes(b.endDate) : 1440,
  }))
  const from = Math.floor(Math.min(480, ...blocks.map((b) => b.start)) / 60) * 60
  const to = Math.ceil(Math.max(1080, ...blocks.map((b) => b.end)) / 60) * 60
  const hours = (to - from) / 60
  const ticks = Array.from({ length: hours }, (_, i) => from + i * 60)
  const percent = (m: number) => (100 * m) / (to - from)
  return (
    <div className="scroll">
      <div
        className="grid-time"
        style={{ '--hours': hours, minWidth: `calc(var(--name-width) + ${hours * 85}px)` } as CSSProperties}
      >
        <div className="track-row times">
          <span className="track-name">Space</span>
          <div className="track">
            {ticks.map((t) => (
              <span key={t}>{clock(t)}</span>
            ))}
          </div>
        </div>
        {resources.map((space) => {
          const events = blocks.filter((b) => b.booking.resourceId === space.id)
          return (
            <div className="track-row" key={space.id}>
              <button className="track-name" onClick={() => open({ kind: 'space', space })}>
                <Photo name={space.name} />
                <strong>{space.name}</strong>
              </button>
              <div className={space.isAvailable ? 'track' : 'track off'}>
                {!space.isAvailable ? (
                  <span>
                    <Wrench />
                    Maintenance
                  </span>
                ) : (
                  ticks.map((t) => {
                    const start = [t, t + 15, t + 30, t + 45].find(
                      (m) => day + 'T' + clock(m) > now && !events.some((b) => b.start < m + 15 && b.end > m),
                    )
                    if (start === undefined) return <span key={t} className="blocked-hour" />
                    const duration = Math.min(
                      60,
                      ...events.filter((b) => b.start > start).map((b) => b.start - start),
                    )
                    return (
                      <button
                        className="slot"
                        key={t}
                        aria-label={`Start a booking in ${space.name} at ${clock(start)}`}
                        onClick={() => open({ kind: 'reserve', space, slot: slot(day, start, duration) })}
                      >
                        <Plus />
                      </button>
                    )
                  })
                )}
                {events.map(({ booking, start, end }) => {
                  const label = booking.customerName + ' · ' + period(booking) + ' · ' + booking.status
                  return (
                    <button
                      key={booking.id}
                      className={'event ' + booking.status.toLowerCase()}
                      aria-label={label}
                      title={label}
                      style={{
                        left: `calc(${percent(start - from)}% + 2px)`,
                        width: `calc(${percent(end - start)}% - 4px)`,
                      }}
                      onClick={() => open({ kind: 'booking', booking })}
                    >
                      <strong>{booking.customerName}</strong>
                      <span>
                        {clock(start)} – {clock(end)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
