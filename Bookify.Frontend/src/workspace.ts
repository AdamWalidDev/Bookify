import { useEffect, useState } from 'react'
import { apiFetch } from './api'

export type Resource = {
  id: number
  name: string
  description: string
  capacity: number
  isAvailable: boolean
}

export type Customer = {
  id: number
  name: string
  email: string
  phone: string
}

export const statuses = ['Pending', 'Confirmed', 'Cancelled', 'Completed'] as const
export type BookingStatus = (typeof statuses)[number]
export type Slot = { startDate: string; endDate: string }
export type Booking = Slot & {
  id: number
  customerId: number
  customerName: string
  resourceId: number
  resourceName: string
  status: BookingStatus
}

export type Data = { resources: Resource[]; customers: Customer[]; bookings: Booking[] }
export type Panel =
  | { kind: 'space'; space: Resource }
  | { kind: 'customer'; customer: Customer }
  | { kind: 'booking'; booking: Booking }
  | { kind: 'edit-space'; space?: Resource }
  | { kind: 'edit-customer'; customer?: Customer }
  | { kind: 'reserve'; booking?: Booking; space?: Resource; customer?: Customer; slot?: Slot }
  | { kind: 'times'; space: Resource; duration: number }
  | { kind: 'search' | 'profile' }

export type Workspace = Data & {
  day: string
  setDay: (day: string) => void
  open: (panel: Panel) => void
}

export type Change = {
  path: string
  method: 'PUT' | 'POST' | 'DELETE'
  body?: object
  message: string
  day?: string
}
export type EditorProps = Workspace & {
  close: () => void
  save: (change: Change) => Promise<boolean>
  busy: boolean
  error: string
}

async function list<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const response = await apiFetch('/api/' + path, { signal })
  if (!response.ok) throw new Error(`Could not load ${path} (${response.status}).`)
  return response.json()
}

// Keep the schedule and the suggested times on the same snapshot. A failed
// bookings request must never make every room look free.
export function useWorkspace() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  function reload() {
    setError('')
    setData(null)
    setRevision((value) => value + 1)
  }

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    Promise.all([
      list<Resource>('resources', signal),
      list<Customer>('customers', signal),
      list<Booking>('bookings', signal),
    ])
      .then(([resources, customers, bookings]) => {
        if (!signal.aborted)
          setData({
            resources,
            customers,
            bookings: bookings.sort((a, b) => a.startDate.localeCompare(b.startDate)),
          })
      })
      .catch((error) => {
        if (!signal.aborted) setError(error instanceof Error ? error.message : 'Unable to load workspace.')
      })
    return () => controller.abort()
  }, [revision])
  return { data, error, reload }
}

const getResponseMessage = async (response: Response) => {
  const body = await response.text()
  if (!body) return `Request failed (${response.status})`

  try {
    const problem = JSON.parse(body) as {
      detail?: string
      title?: string
      errors?: Record<string, string[]>
    }
    return (
      problem.detail ??
      (problem.errors && Object.values(problem.errors).flat().join(' ')) ??
      problem.title ??
      body
    )
  } catch {
    return body
  }
}

export async function writeRecord({ path, method, body }: Change) {
  const response = await apiFetch('/api/' + path, {
    method,
    ...(body && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
  if (!response.ok) throw new Error(await getResponseMessage(response))
}
