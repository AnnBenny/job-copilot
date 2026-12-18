import { useEffect, useState } from 'react'

const API_URL = 'http://127.0.0.1:8000'
const STATUSES = ['Saved', 'Applied', 'Interview', 'Offer', 'Rejected']

function readError(err) {
  if (err instanceof TypeError) {
    return 'Could not reach the backend. Is it running?'
  }
  return err.message
}

function Tracker() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [copiedId, setCopiedId] = useState(null)

  // Load the saved applications when this page opens.
  useEffect(() => {
    async function load() {
      try {
        const response = await fetch(`${API_URL}/applications`)
        const data = await response.json()
        if (!response.ok) {
          throw new Error('Could not load your applications.')
        }
        setItems(data)
      } catch (err) {
        setError(readError(err))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  // Change some fields of one application (status, deadline or notes).
  async function update(id, changes) {
    setError('')
    try {
      const response = await fetch(`${API_URL}/applications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(
          typeof data.detail === 'string' ? data.detail : 'Could not update.'
        )
      }
      setItems((previous) =>
        previous.map((item) => (item.id === id ? { ...item, ...changes } : item))
      )
    } catch (err) {
      setError(readError(err))
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this application?')) return
    setError('')
    try {
      const response = await fetch(`${API_URL}/applications/${id}`, {
        method: 'DELETE',
      })
      if (!response.ok) {
        throw new Error('Could not delete.')
      }
      setItems((previous) => previous.filter((item) => item.id !== id))
    } catch (err) {
      setError(readError(err))
    }
  }

  async function copyLetter(id, text) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      setError('Could not copy. Select the text and copy it by hand.')
    }
  }

  return (
    <div className="tracker">
      <h2>Your applications</h2>

      {error && <div className="card error">{error}</div>}
      {loading && <p className="hint">Loading...</p>}
      {!loading && items.length === 0 && !error && (
        <p className="hint">
          Nothing here yet. Analyze a job, then use "Save to tracker".
        </p>
      )}

      {items.map((item) => {
        // Only show a link if it starts with http:// or https://.
        const safeLink = /^https?:\/\//i.test(item.link || '')
        const hasDetails = item.missing_skills || item.bullets || item.cover_letter

        return (
          <div className="card app-card" key={item.id}>
            <div className="app-head">
              <div>
                <h3>{item.company}</h3>
                <p className="hint">{item.role}</p>
              </div>
              {typeof item.match_score === 'number' && (
                <span className="score-badge">{item.match_score}% match</span>
              )}
            </div>

            <div className="app-row">
              <label>
                Status
                <select
                  value={item.status}
                  onChange={(e) => update(item.id, { status: e.target.value })}
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>
              <label>
                Deadline
                <input
                  type="date"
                  value={item.deadline || ''}
                  onChange={(e) => update(item.id, { deadline: e.target.value })}
                />
              </label>
            </div>

            {safeLink && (
              <p>
                <a href={item.link} target="_blank" rel="noreferrer">
                  Open job posting
                </a>
              </p>
            )}

            <label className="label">Notes</label>
            <textarea
              rows={2}
              defaultValue={item.notes || ''}
              onBlur={(e) => {
                if (e.target.value !== (item.notes || '')) {
                  update(item.id, { notes: e.target.value })
                }
              }}
            />

            {hasDetails && (
              <details className="saved-details">
                <summary>Saved details</summary>
                {item.missing_skills && (
                  <>
                    <h4>Skills to add</h4>
                    <p>{item.missing_skills}</p>
                  </>
                )}
                {item.bullets && (
                  <>
                    <h4>CV bullet points</h4>
                    <div className="letter">{item.bullets}</div>
                  </>
                )}
                {item.cover_letter && (
                  <>
                    <h4>Cover letter</h4>
                    <div className="letter">{item.cover_letter}</div>
                    <button
                      className="copy-button"
                      onClick={() => copyLetter(item.id, item.cover_letter)}
                    >
                      {copiedId === item.id ? 'Copied!' : 'Copy cover letter'}
                    </button>
                  </>
                )}
              </details>
            )}

            <button className="delete-button" onClick={() => remove(item.id)}>
              Delete
            </button>
          </div>
        )
      })}
    </div>
  )
}

export default Tracker