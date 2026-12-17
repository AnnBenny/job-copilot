import { useState } from 'react'
import './App.css'

const API_URL = 'http://127.0.0.1:8000'

function App() {
  const [cvFile, setCvFile] = useState(null)
  const [jobDescription, setJobDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  function handleFileChange(event) {
    const file = event.target.files[0]
    setCvFile(file || null)
    setResult(null)
    setError('')
  }

  async function handleAnalyze() {
  setLoading(true)
  setResult(null)
  setError('')

  const formData = new FormData()
  formData.append('file', cvFile)

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 30000)

  try {
    const response = await fetch(`${API_URL}/upload-cv`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    })
    const data = await response.json()

    if (!response.ok) {
      setError(data.detail || 'Something went wrong.')
    } else {
      setResult(data)
    }
  } catch (err) {
    setError(
      err.name === 'AbortError'
        ? 'The server took too long to respond.'
        : 'Could not reach the backend. Is it running?'
    )
  } finally {
    clearTimeout(timeoutId)
    setLoading(false)
  }
}

  const canAnalyze = cvFile !== null && jobDescription.trim().length > 0

  return (
    <div className="container">
      <h1>AI Job Application Copilot</h1>
      <p className="subtitle">
        Upload your CV and paste a job description to see how well you match.
      </p>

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

      <button
        className="analyze-button"
        onClick={handleAnalyze}
        disabled={!canAnalyze || loading}
      >
        {loading ? 'Uploading...' : 'Analyze'}
      </button>

      {error && <div className="card error">{error}</div>}

      {result && (
        <div className="card result">
          <p>
            <strong>CV saved.</strong> {result.filename} (id {result.id},{' '}
            {result.characters} characters read)
          </p>
          <p className="hint">Start of the text we read from your CV:</p>
          <pre className="preview">{result.preview}</pre>
        </div>
      )}
    </div>
  )
}

export default App