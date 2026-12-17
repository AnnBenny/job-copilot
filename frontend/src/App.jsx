import { useState } from 'react'
import './App.css'

const API_URL = 'http://127.0.0.1:8000'

// The backend sends error messages in "detail". Make sure we only show text.
function errorMessage(data, fallback) {
  return typeof data.detail === 'string' ? data.detail : fallback
}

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

    try {
      // Step 1: upload the CV. The backend saves it and replies with an id.
      const formData = new FormData()
      formData.append('file', cvFile)
      const uploadResponse = await fetch(`${API_URL}/upload-cv`, {
        method: 'POST',
        body: formData,
      })
      const uploadData = await uploadResponse.json()
      if (!uploadResponse.ok) {
        setError(errorMessage(uploadData, 'Could not upload the CV.'))
        return
      }

      // Step 2: ask the backend to analyze that CV against the job description.
      const analyzeResponse = await fetch(`${API_URL}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cv_id: uploadData.id,
          job_description: jobDescription,
        }),
      })
      const analyzeData = await analyzeResponse.json()
      if (!analyzeResponse.ok) {
        setError(errorMessage(analyzeData, 'The analysis failed.'))
        return
      }

      setResult(analyzeData)
    } catch {
      setError('Could not reach the backend. Is it running?')
    } finally {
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
        {loading ? 'Analyzing...' : 'Analyze'}
      </button>

      {error && <div className="card error">{error}</div>}

      {result && (
        <div className="card result">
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
        </div>
      )}
    </div>
  )
}

export default App