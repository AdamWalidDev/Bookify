import { useEffect, useRef, type ReactNode } from 'react'
import {
  CalendarDays,
  ChevronDown,
  Mic,
  Monitor,
  Presentation,
  Search,
  Users,
  Video,
  VolumeX,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react'
import { dayText, friendlyDate, today } from './time'
import type { Resource } from './workspace'

export function IconButton({
  label,
  icon: Icon,
  onClick,
  disabled,
}: {
  label: string
  icon: LucideIcon
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className="icon"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon />
    </button>
  )
}

export function Drawer({
  title,
  close,
  busy,
  children,
}: {
  title: string
  close: () => void
  busy?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLInputElement>('input[type="search"], input[name="name"]')?.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby="modal-heading"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      onClick={(e) => {
        if (!busy && e.target === e.currentTarget && e.clientX < e.currentTarget.getBoundingClientRect().left)
          close()
      }}
    >
      <div className="modal-head">
        <h2 id="modal-heading">{title}</h2>
        <IconButton label="Close form" icon={X} onClick={close} disabled={busy} />
      </div>
      {children}
    </dialog>
  )
}

export function Tag({ status }: { status: string }) {
  return (
    <span className={`tag ${status === 'No times' ? 'full' : status.toLowerCase()}`}>
      {status === 'Maintenance' ? <Wrench /> : <b />}
      {status}
    </span>
  )
}

// Photos illustrate the six built-in spaces. Custom spaces get a neutral cover.
const photos = [
  'Nordic Boardroom',
  'Atelier Workshop Studio',
  'Focus Pod B',
  'Rooftop Lounge',
  'Project Room C',
  'Podcast Studio',
]
export function Photo({ name }: { name: string }) {
  const index = photos.indexOf(name)
  return <span className={`photo ${index < 0 ? 'custom-photo' : 'pic-' + index}`} aria-hidden="true" />
}
export function Features({ space }: { space: Resource }) {
  const amenity = [
    { match: /video conferencing/i, icon: Video, name: 'Video conferencing' },
    { match: /projector/i, icon: Presentation, name: 'Projector' },
    { match: /soundproof/i, icon: VolumeX, name: 'Soundproof' },
    { match: /whiteboard/i, icon: Presentation, name: 'Whiteboard' },
    { match: /microphone/i, icon: Mic, name: 'Microphones' },
    { match: /screen sharing/i, icon: Monitor, name: 'Screen sharing' },
  ].find((item) => item.match.test(space.description))
  return (
    <span className="features">
      <span>
        <Users />
        {space.capacity} {space.capacity === 1 ? 'seat' : 'seats'}
      </span>
      {amenity && (
        <span>
          <amenity.icon />
          {amenity.name}
        </span>
      )}
    </span>
  )
}

export function DatePicker({
  day,
  setDay,
  finder = false,
}: {
  day: string
  setDay: (day: string) => void
  finder?: boolean
}) {
  return (
    <label className={finder ? 'picker day-pick' : 'picker'}>
      <CalendarDays />
      <span>{finder ? friendlyDate(day) : dayText(day)}</span>
      {finder && <ChevronDown />}
      <input
        type="date"
        min={finder ? today() : '0001-01-01'}
        max="9999-12-31"
        aria-label={finder ? 'Find a space on' : 'Schedule date'}
        value={day}
        onChange={(e) => {
          if (e.target.value && e.target.validity.valid) setDay(e.target.value)
        }}
      />
    </label>
  )
}
export function SearchBox({
  label,
  query,
  change,
  shortcut = false,
}: {
  label: string
  query: string
  change: (text: string) => void
  shortcut?: boolean
}) {
  return (
    <label className="search">
      <Search />
      <input
        type="search"
        aria-label={label}
        placeholder={label + '…'}
        value={query}
        onChange={(e) => change(e.target.value)}
      />
      {shortcut && <kbd>/</kbd>}
    </label>
  )
}
