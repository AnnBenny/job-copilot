import { useState } from 'react'
import './App.css'
import Tracker from './Tracker'

const API_URL = import.meta.env.PROD ? '' : 'http://127.0.0.1:8000'
const STATUSES = ['Saved', 'Applied', 'Interview', 'Offer', 'Rejected']

// The backend sends error messages in "detail". Make sure we only show text.
function errorMessage(data, fallback) {
  return typeof data.detail === 'string' ? data.detail : fallback
}

// Turn an error into a message for the user.
function messageFor(err) {
  if (err instanceof TypeError) {
    return 'Could not reach the backend. Is it running?'
  }
  return err.message
}

// Send JSON to the backend and return its answer.
async function postJson(path, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(errorMessage(data, 'Something went wrong.'))
  }
  return data
}

function App() {
  const [view, setView] = useState('analyze') // 'analyze' or 'tracker'
  const [cvFile, setCvFile] = useState(null)
  const [cvId, setCvId] = useState(null)
  const [jobDescription, setJobDescription] = useState('')
  const [busy, setBusy] = useState('') // '', 'analyze' or 'write'
  const [result, setResult] = useState(null)
  const [written, setWritten] = useState(null)
  const [tab, setTab] = useState('match') // 'match' or 'write'
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')

  // Fields for the "Save to tracker" card
  const [company, setCompany] = useState('')
  const [role, setRole] = useState('')
  const [link, setLink] = useState('')
  const [deadline, setDeadline] = useState('')
  const [saveStatus, setSaveStatus] = useState('Saved')
  const [saveMessage, setSaveMessage] = useState('')

  function handleFileChange(event) {
    const file = event.target.files[0]
    setCvFile(file || null)
    setCvId(null)
    setResult(null)
    setWritten(null)
    setError('')
  }

  // Upload the CV only if it has not been uploaded yet, and return its id.
  async function ensureUploaded() {
    if (cvId !== null) return cvId

    const formData = new FormData()
    formData.append('file', cvFile)
    const response = await fetch(`${API_URL}/upload-cv`, {
      method: 'POST',
      body: formData,
    })
    const data = await response.json()
    if (!response.ok) {
      throw new Error(errorMessage(data, 'Could not upload the CV.'))
    }
    setCvId(data.id)
    return data.id
  }

  async function handleAnalyze() {
    setBusy('analyze')
    setTab('match')
    setError('')
    setResult(null)
    try {
      const id = await ensureUploaded()
      const data = await postJson('/analyze', {
        cv_id: id,
        job_description: jobDescription,
      })
      setResult(data)
    } catch (err) {
      setError(messageFor(err))
    } finally {
      setBusy('')
    }
  }

  async function handleWrite() {
    setBusy('write')
    setTab('write')
    setError('')
    setWritten(null)
    try {
      const id = await ensureUploaded()
      const data = await postJson('/generate', {
        cv_id: id,
        job_description: jobDescription,
      })
      setWritten(data)
    } catch (err) {
      setError(messageFor(err))
    } finally {
      setBusy('')
    }
  }

  // Save the company, role and everything the app produced to the tracker.
  async function handleSave() {
    setSaveMessage('')
    setError('')
    try {
      await postJson('/applications', {
        company: company.trim(),
        role: role.trim(),
        status: saveStatus,
        deadline: deadline || null,
        link: link.trim(),
        match_score: result ? result.score : null,
        missing_skills: result ? result.missing.join(', ') : '',
        bullets: written ? written.bullets.join('\n') : '',
        cover_letter: written ? written.cover_letter : '',
      })
      setSaveMessage('Saved! Open the Tracker menu to see it.')
      setCompany('')
      setRole('')
      setLink('')
      setDeadline('')
    } catch (err) {
      setError(messageFor(err))
    }
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(label)
      setTimeout(() => setCopied(''), 2000)
    } catch {
      setError('Could not copy. Select the text and copy it by hand.')
    }
  }

  const ready = cvFile !== null && jobDescription.trim().length > 0
  const working = busy !== ''
  const canSave =
    company.trim() !== '' &&
    role.trim() !== '' &&
    (result !== null || written !== null)

  return (
    <div className="container">
      <h1>AI Job Application Copilot</h1>
      <p className="subtitle">
        Upload your CV and paste a job description to see how well you match.
      </p>

      <div className="nav">
        <button
          className={view === 'analyze' ? 'nav-btn nav-active' : 'nav-btn'}
          onClick={() => setView('analyze')}
        >
          Analyze
        </button>
        <button
          className={view === 'tracker' ? 'nav-btn nav-active' : 'nav-btn'}
          onClick={() => setView('tracker')}
        >
          Tracker
        </button>
      </div>

      {view === 'tracker' ? (
        <Tracker />
      ) : (
        <div className="layout">
          {/* Left side: the inputs */}
          <div className="left">
            <div className="card">
              <label className="label" htmlFor="cv">1. Upload your CV (PDF)</label>
              <input
                id="cv"
                type="file"
                accept=".pdf"
                onChange={handleFileChange}
              />
              {cvFile && <p className="hint">Selected: {cvFile.name}</p>}
            </div>

            <div className="card">
              <label className="label" htmlFor="job">2. Paste the job description</label>
              <textarea
                id="job"
                rows={10}
                placeholder="Paste the full job description here..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
              />
            </div>

            <div className="button-row">
              <button
                className="analyze-button"
                onClick={handleAnalyze}
                disabled={!ready || working}
              >
                {busy === 'analyze' ? 'Analyzing...' : 'Analyze'}
              </button>
              <button
                className="write-button"
                onClick={handleWrite}
                disabled={!ready || working}
              >
                {busy === 'write' ? 'Writing...' : 'Write bullets and cover letter'}
              </button>
            </div>

            {error && <div className="card error">{error}</div>}

            <div className="card">
              <span className="label">3. Save to tracker</span>
              <input
                className="text-input"
                placeholder="Company"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
              <input
                className="text-input"
                placeholder="Job title"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
              <input
                className="text-input"
                placeholder="Link to the job posting (optional)"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
              <div className="app-row">
                <label>
                  Deadline
                  <input
                    type="date"
                    value={deadline}
                    min={new Date().toLocaleDateString('en-CA')}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </label>
                <label>
                  Status
                  <select
                    value={saveStatus}
                    onChange={(e) => setSaveStatus(e.target.value)}
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </label>
              </div>
              <button
                className="save-button"
                onClick={handleSave}
                disabled={!canSave}
              >
                Save to tracker
              </button>
              {!canSave && (
                <p className="hint">
                  Fill in the company and job title, and run Analyze or Write first.
                </p>
              )}
              {saveMessage && <p className="hint">{saveMessage}</p>}
            </div>
          </div>

          {/* Right side: the results, in two tabs */}
          <div className="right">
            <div className="tabs">
              <button
                className={tab === 'match' ? 'tab tab-active' : 'tab'}
                onClick={() => setTab('match')}
              >
                Match
              </button>
              <button
                className={tab === 'write' ? 'tab tab-active' : 'tab'}
                onClick={() => setTab('write')}
              >
                Bullets and cover letter
              </button>
            </div>

            <div className="card result results-panel">
              {tab === 'match' && (
                <>
                  {busy === 'analyze' && <p className="hint">Analyzing your CV...</p>}
                  {busy !== 'analyze' && !result && (
                    <p className="hint">Click Analyze to see your match score here.</p>
                  )}
                  {result && (
                    <>
                      <h2>Match score</h2>
                      <div className="score">{result.score}%</div>
                      <div className="bar">
                        <div className="bar-fill" style={{ width: `${result.score}%` }} />
                      </div>

                      <h3>Skills you have</h3>
                      <ul className="tags">
                        {result.matched.map((skill) => (
                          <li key={skill} className="tag tag-match">{skill}</li>
                        ))}
                      </ul>

                      <h3>Skills to add</h3>
                      <ul className="tags">
                        {result.missing.map((skill) => (
                          <li key={skill} className="tag tag-missing">{skill}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
              )}

              {tab === 'write' && (
                <>
                  {busy === 'write' && <p className="hint">Writing your application...</p>}
                  {busy !== 'write' && !written && (
                    <p className="hint">
                      Click "Write bullets and cover letter" to see them here.
                    </p>
                  )}
                  {written && (
                    <>
                      <h2>Tailored CV bullet points</h2>
                      <ul className="bullets">
                        {written.bullets.map((bullet, index) => (
                          <li key={index}>{bullet}</li>
                        ))}
                      </ul>
                      <button
                        className="copy-button"
                        onClick={() =>
                          copyText(
                            written.bullets.map((b) => `• ${b}`).join('\n'),
                            'bullets'
                          )
                        }
                      >
                        {copied === 'bullets' ? 'Copied!' : 'Copy bullets'}
                      </button>

                      <h2 className="section-gap">Cover letter</h2>
                      <div className="letter">{written.cover_letter}</div>
                      <button
                        className="copy-button"
                        onClick={() => copyText(written.cover_letter, 'letter')}
                      >
                        {copied === 'letter' ? 'Copied!' : 'Copy cover letter'}
                      </button>

                      <p className="hint">
                        Read everything before you use it. AI can make mistakes.
                      </p>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App