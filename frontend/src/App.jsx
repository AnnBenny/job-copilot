import { useState } from 'react'
import './App.css'

function App() {
  const [cvFile, setCvFile] = useState(null)
  const [jobDescription, setJobDescription] = useState('')
  const [submitted, setSubmitted] = useState(false)

  function handleFileChange(event) {
    const file = event.target.files[0]
    setCvFile(file || null)
    setSubmitted(false)
  }

  function handleAnalyze() {
    setSubmitted(true)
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
        disabled={!canAnalyze}
      >
        Analyze
      </button>

      {submitted && (
        <div className="card result">
          <p>
            Ready to analyze <strong>{cvFile.name}</strong> against a job
            description of {jobDescription.length} characters.
          </p>
          <p className="hint">Results will appear here once the backend is connected.</p>
        </div>
      )}
    </div>
  )
}

export default App