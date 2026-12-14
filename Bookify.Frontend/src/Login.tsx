import { useEffect, useState, type SubmitEvent } from 'react'
import { Users } from 'lucide-react'
import './Login.css'
import { API_URL, setToken } from './api'

const slides = [
  { name: 'Nordic Boardroom', photo: 0, seats: 12 },
  { name: 'Atelier Workshop Studio', photo: 1, seats: 20 },
  { name: 'Podcast Studio', photo: 5, seats: 4 },
]

type LoginProps = {
  onLogin: () => void
}

function Login({ onLogin }: LoginProps) {
  const [slide, setSlide] = useState(0)
  const featured = slides[slide]
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSlowWakeup, setIsSlowWakeup] = useState(false)

  // Pre-warm the Render free-tier backend as soon as the login screen opens.
  useEffect(() => {
    fetch(`${API_URL}/api/resources`).catch(() => {
      // Ignore pre-warm errors; the login request will report any actual failure.
    })
  }, [])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    setIsSlowWakeup(false)

    const slowTimer = window.setTimeout(() => {
      setIsSlowWakeup(true)
    }, 3000)

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })

      if (!response.ok) {
        throw new Error(
          response.status === 401 ? 'Invalid username or password.' : `Login failed (${response.status})`,
        )
      }

      const { token } = (await response.json()) as { token: string }
      setToken(token)
      onLogin()
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message === 'Failed to fetch'
            ? 'Unable to connect. Please wait about 30 seconds and try again.'
            : loginError.message
          : 'Login failed.',
      )
    } finally {
      window.clearTimeout(slowTimer)
      setIsSubmitting(false)
      setIsSlowWakeup(false)
    }
  }

  return (
    <main className="entrance">
      <div className="welcome-content">
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          Bookify
        </div>
        <form className="enter-panel" aria-labelledby="login-title" onSubmit={handleSubmit}>
          <h1 id="login-title">Welcome back</h1>
          <p>Sign in to manage your spaces and bookings.</p>
          <div className="fields login-fields">
            <label>
              Username
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                placeholder="Enter username"
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="Enter password"
                required
              />
            </label>

            {isSlowWakeup && !error && (
              <div className="feedback" role="status">
                <span>The workspace is starting up. This can take about 30 seconds.</span>
              </div>
            )}

            {error && (
              <p className="feedback bad" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </button>
          </div>
        </form>
        <span className="entry-note">Bookify · Workspace</span>
      </div>
      <section className="cover" aria-label="Featured spaces">
        <span key={slide} className={`photo pic-${featured.photo}`} aria-hidden="true" />
        <div className="cover-info">
          <div aria-live="polite">
            <h2>{featured.name}</h2>
            <p>
              <Users />
              {featured.seats} seats
            </p>
          </div>
          <div id="entry-pager">
            {slides.map(({ name }, index) => (
              <button
                key={name}
                type="button"
                aria-label={`Show ${name}`}
                aria-pressed={slide === index}
                onClick={() => setSlide(index)}
              />
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}

export default Login
