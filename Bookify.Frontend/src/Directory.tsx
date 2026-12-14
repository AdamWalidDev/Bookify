import { useState } from 'react'
import { CalendarPlus, ChevronDown, ChevronRight, Ellipsis } from 'lucide-react'
import { active, inDay, period } from './time'
import { statuses, type Booking, type Panel, type Workspace } from './workspace'
import { IconButton, Photo, SearchBox, Tag } from './UI'

type Open = { open: Workspace['open'] }
export function BookingList({ bookings, open }: { bookings: Booking[] } & Open) {
  if (!bookings.length) return <p className="empty">No matching bookings.</p>
  return (
    <div className="booking-list">
      {bookings.map((b) => (
        <button className="booking-row" key={b.id} onClick={() => open({ kind: 'booking', booking: b })}>
          <span className="who">
            <Photo name={b.resourceName} />
            <span>
              <strong>{b.resourceName}</strong>
              <small>{b.customerName}</small>
            </span>
          </span>
          <span className="date-str">{period(b)}</span>
          <Tag status={b.status} />
          <ChevronRight />
        </button>
      ))}
    </div>
  )
}

export function Directory({
  customers,
  bookings,
  open,
  page,
  status,
  setStatus,
}: Workspace & { page: 'customers' | 'bookings'; status: string; setStatus: (value: string) => void }) {
  const [query, setQuery] = useState('')
  const [date, setDate] = useState('')
  const matches = (value: string) => value.toLowerCase().includes(query.trim().toLowerCase())
  const people = customers.filter((c) => matches([c.name, c.email, c.phone].join(' ')))
  const rows = bookings.filter(
    (b) =>
      (!date || inDay(b, date)) &&
      (!status || status === b.status) &&
      matches([b.resourceName, b.customerName, '#' + b.id].join(' ')),
  )
  return (
    <section className="panel directory" aria-label={page}>
      <div className="tools">
        <SearchBox label={'Search ' + page} query={query} change={setQuery} />
        {page === 'bookings' && (
          <>
            <label className="select">
              <select
                aria-label="Filter by status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">Status</option>
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <input
              aria-label="Filter bookings by date"
              type="date"
              id="filterDate"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </>
        )}
        {(query || date || status) && (
          <button
            className="text-button"
            onClick={() => {
              setStatus('')
              setQuery('')
              setDate('')
            }}
          >
            Clear
          </button>
        )}
      </div>
      {page === 'bookings' ? (
        <BookingList bookings={rows} open={open} />
      ) : people.length ? (
        people.map((c) => {
          const details = () => open({ kind: 'customer', customer: c })
          const count = bookings.filter((b) => b.customerId === c.id && active(b)).length
          return (
            <article className="record" aria-label={c.name} key={c.id}>
              <button className="who" onClick={details}>
                <span className="avatar">
                  {c.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((s) => s[0])
                    .join('')
                    .toUpperCase()}
                </span>
                <span>
                  <strong>{c.name}</strong>
                  <small>{c.email}</small>
                </span>
              </button>
              <div className="record-data">
                <span>{c.phone}</span>
                <span>
                  {count} active booking{count !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="row-actions">
                <button
                  className="plain compact"
                  aria-label="New booking"
                  onClick={() => open({ kind: 'reserve', customer: c })}
                >
                  <CalendarPlus />
                  Book
                </button>
                <IconButton label={'Manage ' + c.name} icon={Ellipsis} onClick={details} />
              </div>
            </article>
          )
        })
      ) : (
        <p className="empty">
          {customers.length ? 'No matching customers.' : 'Add your first customer to get started.'}
        </p>
      )}
    </section>
  )
}

export function SearchWorkspace({ resources, customers, bookings, open }: Workspace) {
  const [query, setQuery] = useState('')
  const entries: { title: string; subtitle: string; panel: Panel }[] = [
    ...resources.map((space) => ({
      title: space.name,
      subtitle: 'Space · ' + space.capacity + ' seats',
      panel: { kind: 'space' as const, space },
    })),
    ...customers.map((customer) => ({
      title: customer.name,
      subtitle: customer.email,
      panel: { kind: 'customer' as const, customer },
    })),
    ...bookings.map((booking) => ({
      title: booking.resourceName + ' · ' + booking.customerName,
      subtitle: period(booking) + ' · ' + booking.status + ' · #' + booking.id,
      panel: { kind: 'booking' as const, booking },
    })),
  ]
  const results = entries.filter((item) =>
    (item.title + ' ' + item.subtitle).toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <div className="body">
      <SearchBox label="Search spaces, customers and bookings" query={query} change={setQuery} />
      <div className="results">
        {results.length ? (
          results.map(({ title, subtitle, panel }, index) => (
            <button key={index} className="result" onClick={() => open(panel)}>
              <span>
                <strong>{title}</strong>
                <small>{subtitle}</small>
              </span>
              <ChevronRight />
            </button>
          ))
        ) : (
          <p>No results found.</p>
        )}
      </div>
    </div>
  )
}
