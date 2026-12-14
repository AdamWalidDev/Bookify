import { useState } from 'react'
import {
  CalendarPlus,
  Plus,
  Bookmark,
  CalendarDays,
  ChevronDown,
  Clock,
  Ellipsis,
  LayoutGrid,
  List,
  SlidersHorizontal,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { DatePicker, Drawer, Features, IconButton, Photo, SearchBox, Tag } from './UI'
import { clock, displaySlots, durations, freeSlots, plusDays, slot, times, today } from './time'
import type { Resource, Workspace } from './workspace'

const defaults = { seats: 0, status: 'All', at: '', saved: false }
type Filters = typeof defaults
const savedKey = 'bookify.saved-spaces'

function readSaved(): number[] {
  try {
    const ids = JSON.parse(localStorage.getItem(savedKey) || '[]')
    if (Array.isArray(ids)) return ids.filter(Number.isInteger)
  } catch {
    /* Bookmarks can still be used during this session. */
  }
  return []
}

function Capacities() {
  return (
    <>
      <option value="0">Any capacity</option>
      {[2, 4, 6, 8, 10, 12, 16, 20, 30, 40].map((n) => (
        <option key={n} value={n}>
          {n}+ seats
        </option>
      ))}
    </>
  )
}
function Durations() {
  return durations.map(([n, text]) => (
    <option key={n} value={n}>
      {text}
    </option>
  ))
}
function FiltersForm({
  filters,
  duration,
  apply,
  reset,
  close,
}: {
  filters: Filters
  duration: number
  apply: (value: Filters) => void
  reset: () => void
  close: () => void
}) {
  return (
    <Drawer title="Filters" close={close}>
      <form
        className="fields body"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          apply({
            seats: Number(f.get('seats')),
            at: String(f.get('at')),
            status: String(f.get('status')),
            saved: f.has('saved'),
          })
        }}
      >
        <label>
          Start time
          <select name="at" defaultValue={filters.at}>
            <option value="">Any start time</option>
            {times(duration).map((t) => (
              <option key={t} value={t}>
                {clock(t)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Minimum capacity
          <select name="seats" defaultValue={filters.seats}>
            <Capacities />
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={filters.status}>
            <option value="All">All spaces</option>
            <option value="Available">Available only</option>
            <option value="Maintenance">Under maintenance</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" name="saved" defaultChecked={filters.saved} />
          Saved spaces only
        </label>
        <div className="form-end">
          <button type="button" className="plain" onClick={reset}>
            Reset
          </button>
          <button className="primary">Apply filters</button>
        </div>
      </form>
    </Drawer>
  )
}

type FinderProps = Workspace & { now: string }
export function Spaces({ resources, bookings, day, setDay, now, open }: FinderProps) {
  const [query, setQuery] = useState('')
  const [layout, setLayout] = useState('grid')
  const [duration, setDuration] = useState(60)
  const [saved, setSaved] = useState(readSaved)
  const [filters, setFilters] = useState(defaults)
  const [filtering, setFiltering] = useState(false)
  const { seats, at, status } = filters
  function reset() {
    setFilters(defaults)
    setQuery('')
    setFiltering(false)
  }
  function toggle(id: number) {
    const next = saved.includes(id) ? saved.filter((n) => n !== id) : [...saved, id]
    setSaved(next)
    try {
      localStorage.setItem(savedKey, JSON.stringify(next))
    } catch {
      /* Session only */
    }
  }
  const visible = resources
    .filter(
      (r) =>
        r.capacity >= seats &&
        (!filters.saved || saved.includes(r.id)) &&
        (r.name + ' ' + r.description).toLowerCase().includes(query.trim().toLowerCase()),
    )
    .map((space) => ({ space, free: freeSlots(space, bookings, day, duration, now) }))
    .filter(
      ({ space, free }) =>
        (status === 'All' || (status === 'Available' ? free.length : !space.isAvailable)) &&
        (!at || free.includes(Number(at))),
    )
  const criteria = [
    filters.saved && 'Saved spaces',
    seats > 0 && seats + '+ seats',
    at && 'Starts at ' + clock(+at),
    status !== 'All' && status,
  ].filter(Boolean)
  const rooms = resources.filter((r) => r.isAvailable)
  function reserve() {
    const match = visible.find((row) => row.free.length)
    if (!match) {
      open({ kind: 'reserve' })
      return
    }
    const time = at ? +at : (match.free.find((t) => t >= 540) ?? match.free[0])
    open({ kind: 'reserve', space: match.space, slot: slot(day, time, duration) })
  }
  return (
    <>
      <div className="heading">
        <div>
          <h1>Spaces</h1>
          <p className="subtitle">
            {rooms.length} of {resources.length} spaces open for booking ·{' '}
            {rooms.reduce((sum, r) => sum + r.capacity, 0)} seats
          </p>
        </div>
        <div className="head-actions">
          <button className="plain" onClick={() => open({ kind: 'edit-space' })}>
            <Plus />
            Add space
          </button>
          <button className="primary" onClick={reserve}>
            <CalendarPlus />
            New booking
          </button>
        </div>
      </div>
      <section className="finder" aria-label="Find a space">
        <div className="control-bar">
          <SearchBox label="Search spaces" query={query} change={setQuery} shortcut />
          <DatePicker day={day} setDay={setDay} finder />
          <label className="picker-control">
            <Clock />
            <select
              id="length"
              aria-label="Duration"
              value={duration}
              onChange={(e) => {
                const length = Number(e.target.value)
                setDuration(length)
                if (+at + length > 1080) setFilters({ ...filters, at: '' })
              }}
            >
              <Durations />
            </select>
            <ChevronDown />
          </label>
          <label className="picker-control">
            <Users />
            <select
              id="size"
              aria-label="Minimum seats"
              value={seats}
              onChange={(e) => setFilters({ ...filters, seats: Number(e.target.value) })}
            >
              <Capacities />
            </select>
            <ChevronDown />
          </label>
          <button
            className={'plain refine' + (criteria.length ? ' on' : '')}
            onClick={() => setFiltering(true)}
          >
            <SlidersHorizontal />
            Filters
          </button>
          <div className="switch layouts" role="group" aria-label="Display spaces">
            <button aria-pressed={layout === 'grid'} aria-label="Grid view" onClick={() => setLayout('grid')}>
              <LayoutGrid />
            </button>
            <button aria-pressed={layout === 'list'} aria-label="List view" onClick={() => setLayout('list')}>
              <List />
            </button>
          </div>
        </div>
        <div className="filter-details">
          {(criteria.length > 0 || query) && (
            <>
              <span>{[visible.length + ' found', ...criteria].join(' · ')}</span>
              <button className="text-button" onClick={reset}>
                <X />
                Clear filters
              </button>
            </>
          )}
        </div>
        <span className="visually-hidden" aria-live="polite">
          {visible.length} spaces found
        </span>
        <div id="space-results" className={'display-' + layout}>
          {visible.map(({ space, free }) => {
            const { id, name, isAvailable } = space
            const details = () => open({ kind: 'space', space })
            const more = () => open({ kind: 'times', space, duration })
            const state = !isAvailable ? 'Maintenance' : free.length ? 'Available' : 'No times'
            return (
              <article className="space-tile" key={id} aria-label={name}>
                <div className="visual">
                  <button className="room-photo" aria-label={'View ' + name} onClick={details}>
                    <Photo name={name} />
                  </button>
                  <Tag status={state} />
                  <button
                    className="bookmark"
                    aria-label={'Save ' + name}
                    aria-pressed={saved.includes(id)}
                    onClick={() => toggle(id)}
                  >
                    <Bookmark />
                  </button>
                </div>
                <div className="tile-body">
                  <div className="tile-title">
                    <h2>
                      <button onClick={details}>{name}</button>
                    </h2>
                    <IconButton icon={Ellipsis} label={'Manage ' + name} onClick={details} />
                  </div>
                  <Features space={space} />
                  <div className="slot-choices">
                    {!isAvailable ? (
                      <button className="unavailable" onClick={details}>
                        <Wrench />
                        Manage maintenance
                      </button>
                    ) : free.length ? (
                      <>
                        {displaySlots(free, duration, at ? +at : undefined).map((t) => (
                          <button
                            key={t}
                            className={'start-time' + (+at === t ? ' preferred' : '')}
                            title={clock(t) + '–' + clock(t + duration)}
                            onClick={() => open({ kind: 'reserve', space, slot: slot(day, t, duration) })}
                          >
                            {clock(t)}
                          </button>
                        ))}
                        <button className="all-times" onClick={more}>
                          All times
                        </button>
                      </>
                    ) : (
                      <button className="unavailable" onClick={more}>
                        <CalendarDays />
                        Find another day
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
        {!visible.length && (
          <div className="nothing">
            <h2>{resources.length ? 'No spaces match' : 'Add your first space'}</h2>
            {resources.length > 0 && (
              <>
                <p>Try a different time, duration or room size.</p>
                <button className="plain" onClick={reset}>
                  Show all spaces
                </button>
              </>
            )}
          </div>
        )}
        {filtering && (
          <FiltersForm
            filters={filters}
            duration={duration}
            apply={(next) => {
              setFilters(next)
              setFiltering(false)
            }}
            reset={reset}
            close={() => setFiltering(false)}
          />
        )}
      </section>
    </>
  )
}

export function Times({
  space,
  duration,
  day,
  bookings,
  now,
  open,
}: FinderProps & { space: Resource; duration: number }) {
  const [date, setDate] = useState(day)
  const [length, setLength] = useState(duration)
  const available = freeSlots(space, bookings, date, length, now)
  return (
    <div className="body">
      <div className="time-room">
        <Photo name={space.name} />
        <div>
          <h3>{space.name}</h3>
          <Features space={space} />
        </div>
      </div>
      <div className="time-fields fields">
        <label>
          Date
          <input
            type="date"
            min={today()}
            value={date}
            onChange={(e) => {
              if (e.target.value && e.target.validity.valid) setDate(e.target.value)
            }}
          />
        </label>
        <label>
          Duration
          <select value={length} onChange={(e) => setLength(+e.target.value)}>
            <Durations />
          </select>
        </label>
      </div>
      <p className="note">Select a start time</p>
      {available.length ? (
        <div className="time-matrix">
          {times(length).map((t) => (
            <button
              key={t}
              disabled={!available.includes(t)}
              className="start-time"
              onClick={() => open({ kind: 'reserve', space, slot: slot(date, t, length) })}
            >
              {clock(t)}
            </button>
          ))}
        </div>
      ) : (
        <>
          <p>No open times for this date and duration.</p>
          <button className="plain" onClick={() => setDate(plusDays(date, 1))}>
            <CalendarDays />
            Next day
          </button>
        </>
      )}
    </div>
  )
}
