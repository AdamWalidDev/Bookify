import { Check, ChevronRight, Clock, Pencil, Plus, Wrench } from 'lucide-react'
import type { SubmitEvent } from 'react'
import { active, period } from './time'
import type { Booking, BookingStatus, Customer, EditorProps, Resource } from './workspace'
import { Features, Photo, Tag } from './UI'

type RecordProps = EditorProps &
  ({ space: Resource; customer?: never } | { customer: Customer; space?: never })

export function RecordForm({
  space,
  customer,
  busy,
  error,
  save,
  close,
  kind,
}: EditorProps & { space?: Resource; customer?: Customer; kind: 'edit-space' | 'edit-customer' }) {
  const room = kind === 'edit-space'
  const item = space ?? customer
  const label = room ? 'space' : 'customer'
  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const field = (key: string) => String(form.get(key) ?? '').trim()
    const name = field('name')
    const body = room
      ? {
          name,
          capacity: Number(field('capacity')),
          description: field('description'),
          isAvailable: form.has('available'),
        }
      : { name, email: field('email'), phone: field('phone') }
    void save({
      path: (room ? 'resources' : 'customers') + (item ? '/' + item.id : ''),
      method: item ? 'PUT' : 'POST',
      body,
      message: name + (item ? ' updated.' : ' added.'),
    })
  }

  return (
    <form
      id="editor"
      className="fields body"
      aria-label={(item ? 'Edit ' : 'Add ') + label}
      onSubmit={submit}
    >
      <label>
        {room ? 'Room name' : 'Name'}
        <input
          name="name"
          defaultValue={item?.name}
          required
          pattern=".*\S.*"
          maxLength={100}
          disabled={busy}
        />
      </label>
      {room ? (
        <>
          <label>
            Description
            <textarea
              name="description"
              rows={4}
              maxLength={500}
              defaultValue={space?.description}
              disabled={busy}
            />
          </label>
          <label>
            Capacity
            <input
              type="number"
              min={1}
              max={1000}
              name="capacity"
              defaultValue={space?.capacity ?? 8}
              required
              disabled={busy}
            />
          </label>
          <label className="check">
            <input
              name="available"
              type="checkbox"
              defaultChecked={space?.isAvailable ?? true}
              disabled={busy}
            />
            Available for booking
          </label>
        </>
      ) : (
        <>
          <label>
            Email
            <input
              type="email"
              name="email"
              required
              maxLength={100}
              defaultValue={customer?.email}
              disabled={busy}
            />
          </label>
          <label>
            Phone (optional)
            <input type="tel" name="phone" maxLength={20} defaultValue={customer?.phone} disabled={busy} />
          </label>
        </>
      )}
      {error && (
        <div role="alert" className="feedback bad">
          {error}
        </div>
      )}
      <div className="form-end">
        <button className="plain" type="button" onClick={close} disabled={busy}>
          Cancel
        </button>
        <button className="primary" disabled={busy}>
          {busy ? 'Saving…' : item ? 'Save changes' : 'Save ' + label}
        </button>
      </div>
    </form>
  )
}

export function RecordDetails({ space, customer, bookings, busy, error, open, save }: RecordProps) {
  const item = space ?? customer
  const related = bookings.filter((b) => (space ? b.resourceId === space.id : b.customerId === customer.id))
  const path = (space ? 'resources/' : 'customers/') + item.id
  function remove() {
    if (window.confirm(`Delete "${item.name}"? This cannot be undone.`))
      void save({ path, method: 'DELETE', message: item.name + ' deleted.' })
  }
  return (
    <div className="body">
      {space ? (
        <>
          <div className="wide-image">
            <Photo name={space.name} />
          </div>
          <Tag status={space.isAvailable ? 'Available' : 'Maintenance'} />
          <Features space={space} />
          <p>{space.description}</p>
        </>
      ) : (
        <p>
          {customer.email}
          <br />
          {customer.phone}
        </p>
      )}
      <div className="row-actions">
        <button
          className="primary"
          disabled={busy || space?.isAvailable === false}
          onClick={() => open(space ? { kind: 'reserve', space } : { kind: 'reserve', customer })}
        >
          <Plus />
          New booking
        </button>
        <button
          className="plain"
          disabled={busy}
          onClick={() => open(space ? { kind: 'edit-space', space } : { kind: 'edit-customer', customer })}
        >
          <Pencil />
          Edit
        </button>
        {space && (
          <button
            className="plain"
            disabled={busy}
            onClick={() =>
              save({
                path,
                method: 'PUT',
                body: {
                  name: space.name,
                  capacity: space.capacity,
                  description: space.description,
                  isAvailable: !space.isAvailable,
                },
                message: space.isAvailable ? 'Bookings paused for maintenance.' : 'Bookings resumed.',
              })
            }
          >
            <Wrench />
            {space.isAvailable ? 'Pause for maintenance' : 'Resume bookings'}
          </button>
        )}
      </div>
      {error && (
        <p className="feedback bad" role="alert">
          {error}
        </p>
      )}
      <h3>Bookings</h3>
      {related.map((b) => (
        <button
          className="result"
          key={b.id}
          disabled={busy}
          onClick={() => open({ kind: 'booking', booking: b })}
        >
          <span>
            <strong>{space ? b.customerName : b.resourceName}</strong>
            <small>{period(b)}</small>
          </span>
          <Tag status={b.status} />
        </button>
      ))}
      {related.length ? (
        <p className="note">Records with bookings can’t be deleted.</p>
      ) : (
        <>
          <p>No bookings yet.</p>
          <button className="danger" onClick={remove} disabled={busy}>
            Delete {space ? 'space' : 'customer'}
          </button>
        </>
      )}
    </div>
  )
}

export function BookingDetails({
  booking: b,
  resources,
  customers,
  open,
  save,
  busy,
  error,
}: EditorProps & { booking: Booking }) {
  const space = resources.find((r) => r.id === b.resourceId)
  const customer = customers.find((c) => c.id === b.customerId)
  const path = 'bookings/' + b.id
  function change(status: BookingStatus) {
    if (status === 'Cancelled' && !window.confirm(`Cancel booking #${b.id}?`)) return
    void save({
      path,
      method: 'PUT',
      body: { startDate: b.startDate, endDate: b.endDate, status },
      message: `Booking #${b.id} ${status.toLowerCase()}.`,
    })
  }
  function remove() {
    if (window.confirm(`Delete booking #${b.id}? This cannot be undone.`))
      void save({ path, method: 'DELETE', message: 'Booking deleted.' })
  }
  return (
    <div className="body">
      <div className="wide-image">
        <Photo name={b.resourceName} />
      </div>
      <div className="spaced">
        <h3>{b.resourceName}</h3>
        <Tag status={b.status} />
      </div>
      <p className="inline">
        <Clock />
        {period(b)}
      </p>
      {customer && (
        <button className="result" disabled={busy} onClick={() => open({ kind: 'customer', customer })}>
          <span>
            <strong>{customer.name}</strong>
            <small>{customer.email}</small>
          </span>
          <ChevronRight />
        </button>
      )}
      {space && !space.isAvailable && <p className="warning">This space is under maintenance.</p>}
      {active(b) && (
        <div className="row-actions">
          <button
            className="plain"
            disabled={busy || !space?.isAvailable}
            onClick={() => open({ kind: 'reserve', booking: b })}
          >
            <Pencil />
            Edit booking
          </button>
          {b.status === 'Pending' && (
            <button
              className="primary"
              disabled={busy || !space?.isAvailable}
              onClick={() => change('Confirmed')}
            >
              <Check />
              Confirm
            </button>
          )}
          {b.status === 'Confirmed' && (
            <button className="primary" disabled={busy} onClick={() => change('Completed')}>
              <Check />
              Complete
            </button>
          )}
        </div>
      )}
      <div className="row-actions">
        {active(b) && (
          <button className="danger" onClick={() => change('Cancelled')} disabled={busy}>
            Cancel booking
          </button>
        )}
        <button className="danger" disabled={busy} onClick={remove}>
          Delete booking
        </button>
      </div>
      {error && (
        <div className="feedback bad" role="alert">
          {error}
        </div>
      )}
    </div>
  )
}
