import { useEffect, useState } from 'react'
import {
  Bell,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ClipboardCheck,
  Layers,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  UserRound,
  Users,
} from 'lucide-react'
import './App.css'
import './Spaces.css'
import BookingForm from './BookingForm'
import { Directory, SearchWorkspace } from './Directory'
import { BookingDetails, RecordDetails, RecordForm } from './Records'
import Schedule from './Schedule'
import { Spaces, Times } from './Spaces'
import { Drawer, IconButton } from './UI'
import { active, dayText, inDay, localStamp, plusDays, today } from './time'
import { useWorkspace, writeRecord, type Change, type EditorProps, type Panel } from './workspace'

const pages = [
  ['spaces', 'Spaces', Layers],
  ['schedule', 'Schedule', CalendarDays],
  ['bookings', 'Bookings', ClipboardCheck],
  ['customers', 'Customers', Users],
] as const

// The previous #resources URL still opens Spaces.
const currentPage = () => pages.find(([id]) => window.location.hash === '#' + id) ?? pages[0]

function panelTitle(panel: Panel) {
  switch (panel.kind) {
    case 'space':
      return panel.space.name
    case 'customer':
      return panel.customer.name
    case 'booking':
      return 'Booking details'
    case 'times':
      return 'Available times'
    case 'reserve':
      return panel.booking ? 'Edit booking' : 'New booking'
    case 'edit-space':
      return panel.space ? 'Edit space' : 'Add space'
    case 'edit-customer':
      return panel.customer ? 'Edit customer' : 'Add customer'
    case 'search':
      return 'Search workspace'
    case 'profile':
      return 'Workspace'
  }
}

function PanelContent({
  panel,
  now,
  onLogout,
  ...props
}: EditorProps & { panel: Panel; now: string; onLogout: () => void }) {
  switch (panel.kind) {
    case 'search':
      return <SearchWorkspace {...props} />
    case 'profile':
      return (
        <div className="body">
          <button className="plain" onClick={onLogout}>
            <LogOut />
            Sign out
          </button>
        </div>
      )
    case 'space':
    case 'customer':
      return <RecordDetails {...props} {...panel} />
    case 'booking':
      return <BookingDetails {...props} booking={panel.booking} />
    case 'times':
      return <Times {...props} {...panel} now={now} />
    case 'reserve':
      return <BookingForm {...props} {...panel} />
    case 'edit-space':
    case 'edit-customer':
      return <RecordForm {...props} {...panel} />
  }
}

export default function App({ onLogout }: { onLogout: () => void }) {
  const { data, error: loadError, reload } = useWorkspace()
  const [[page, title], setPage] = useState(currentPage)
  const [day, setDay] = useState(() => plusDays(today(), 1))
  const [now, setNow] = useState(() => localStamp(new Date()))
  const [status, setStatus] = useState('')
  const [directoryKey, setDirectoryKey] = useState(0)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  function open(next: Panel | null) {
    setError('')
    setPanel(next)
  }
  const close = () => open(null)

  useEffect(() => {
    function navigate() {
      setPage(currentPage())
      setPanel(null)
      setStatus('')
      window.scrollTo(0, 0)
    }
    function shortcut(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && data) {
        e.preventDefault()
        setPanel({ kind: 'search' })
      }
      if (e.key === '/' && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        document.querySelector<HTMLInputElement>('main input[type=search]')?.focus()
      }
    }
    const timer = window.setInterval(() => setNow(localStamp(new Date())), 30000)
    window.addEventListener('keydown', shortcut)
    window.addEventListener('hashchange', navigate)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('keydown', shortcut)
    }
  }, [data])
  useEffect(() => {
    document.title = title + ' · Bookify'
  }, [title])
  useEffect(() => {
    if (!notice) return
    const delay = window.setTimeout(() => setNotice(''), 3500)
    return () => window.clearTimeout(delay)
  }, [notice])

  async function save(change: Change) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      await writeRecord(change)
      if (change.day) setDay(change.day)
      close()
      setNotice(change.message)
      reload()
      return true
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save changes.')
      return false
    } finally {
      setBusy(false)
    }
  }

  const pending = data?.bookings.filter((b) => b.status === 'Pending').length || 0
  const count = (n: number, label: string) => n + ' ' + label + (n === 1 ? '' : 's')
  const subtitle =
    data &&
    {
      spaces: '',
      schedule:
        dayText(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) +
        ' · ' +
        count(data.bookings.filter((b) => active(b) && inDay(b, day)).length, 'booking'),
      bookings: `${count(data.bookings.filter(active).length, 'active booking')} · ${pending} pending`,
      customers: count(data.customers.length, 'customer'),
    }[page]
  const selectedDay = page === 'spaces' && day < now.slice(0, 10) ? now.slice(0, 10) : day
  const workspace = {
    ...(data ?? { resources: [], customers: [], bookings: [] }),
    day: selectedDay,
    setDay,
    open,
  }
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to workspace
      </a>
      <header className="top">
        <div className="wrap head">
          <a className="brand" href="#spaces">
            <img src="/favicon.svg" alt="" />
            Bookify
          </a>
          <nav aria-label="Workspace">
            {pages.map(([id, label, Icon]) => (
              <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined}>
                <Icon />
                {label}
              </a>
            ))}
          </nav>
          <div className="utilities">
            <IconButton
              icon={Search}
              label="Search workspace"
              onClick={() => open({ kind: 'search' })}
              disabled={!data}
            />
            <button
              className="icon"
              aria-label="Pending bookings"
              onClick={() => {
                if (page !== 'bookings') window.history.pushState(null, '', '#bookings')
                setPage(currentPage())
                setStatus('Pending')
                setDirectoryKey((key) => key + 1)
                window.scrollTo(0, 0)
              }}
            >
              <Bell />
              {pending > 0 && <span id="notice" />}
            </button>
            <button
              className="account"
              aria-label="Workspace settings"
              onClick={() => open({ kind: 'profile' })}
            >
              <span>
                <UserRound />
              </span>
              <ChevronDown />
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="wrap" tabIndex={-1} data-page={page}>
        {(page !== 'spaces' || !data) && (
          <div className="heading">
            <div>
              <h1>{title}</h1>
              <p className="subtitle">{subtitle}</p>
            </div>
            <div className="head-actions">
              {page === 'customers' ? (
                <button className="primary" onClick={() => open({ kind: 'edit-customer' })} disabled={!data}>
                  <Plus />
                  Add customer
                </button>
              ) : (
                <button className="primary" onClick={() => open({ kind: 'reserve' })} disabled={!data}>
                  <CalendarPlus />
                  New booking
                </button>
              )}
            </div>
          </div>
        )}
        {loadError ? (
          <div className="feedback bad" role="alert">
            {loadError}
            <button onClick={reload}>Try again</button>
          </div>
        ) : !data ? (
          <p className="empty" role="status">
            Loading workspace…
          </p>
        ) : page === 'spaces' ? (
          <Spaces {...workspace} now={now} />
        ) : page === 'schedule' ? (
          <Schedule {...workspace} now={now} />
        ) : (
          <Directory
            key={page + directoryKey}
            {...workspace}
            page={page}
            status={status}
            setStatus={setStatus}
          />
        )}
      </main>
      <footer className="wrap">
        <span>Bookify · Workspace</span>
        <button onClick={reload}>
          <RefreshCw />
          Refresh
        </button>
      </footer>
      {panel && (
        <Drawer key={panel.kind} title={panelTitle(panel)} close={close} busy={busy}>
          <PanelContent
            {...workspace}
            onLogout={onLogout}
            panel={panel}
            now={now}
            close={close}
            busy={busy}
            save={save}
            error={error}
          />
        </Drawer>
      )}
      <div id="toast" className={notice ? 'visible' : ''} role="status">
        {notice}
      </div>
    </>
  )
}
