import { useState, useEffect } from 'react'
import { initGoogleAPI, signIn, getTodaysEvents, createCalendarEvent, deleteCalendarEvent, updateCalendarEvent, type CalendarEvent, type CreateEventParams } from './googleAuth'
import { sendPromptToGemini } from './geminiService'
import { processCalendarPrompt, type GeminiCalendarResponse, type CalendarAction } from './geminiCalendarService'

function App() {
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [creating, setCreating] = useState(false)
  
  // Prompt state
  const [prompt, setPrompt] = useState('')
  const [geminiResponse, setGeminiResponse] = useState<string | null>(null)
  const [processingPrompt, setProcessingPrompt] = useState(false)
  const [calendarActionsTaken, setCalendarActionsTaken] = useState<string[]>([])
  
  // Form state
  const [eventTitle, setEventTitle] = useState('')
  const [eventDescription, setEventDescription] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [eventStartTime, setEventStartTime] = useState('10:00')
  const [eventEndTime, setEventEndTime] = useState('11:00')

  useEffect(() => {
    // Initialize Google API on mount
    initGoogleAPI().catch((err) => {
      console.error('Failed to initialize Google API:', err)
    })
    
    // Set default date to today
    const today = new Date().toISOString().split('T')[0]
    setEventDate(today)
  }, [])

  const handleClick = async () => {
    setLoading(true)
    setError(null)

    try {
      // Sign in with Google
      await signIn()
      setIsAuthenticated(true)

      // Fetch today's calendar events
      const todaysEvents = await getTodaysEvents()
      setEvents(todaysEvents)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sign in or fetch calendar')
      setIsAuthenticated(false)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    setError(null)

    try {
      // Combine date and time into ISO format
      const startDateTime = new Date(`${eventDate}T${eventStartTime}`).toISOString()
      const endDateTime = new Date(`${eventDate}T${eventEndTime}`).toISOString()

      const eventParams: CreateEventParams = {
        summary: eventTitle,
        description: eventDescription,
        startDateTime,
        endDateTime,
      }

      await createCalendarEvent(eventParams)

      // Refresh the events list
      const todaysEvents = await getTodaysEvents()
      setEvents(todaysEvents)

      // Reset form
      setEventTitle('')
      setEventDescription('')
      const today = new Date().toISOString().split('T')[0]
      setEventDate(today)
      setEventStartTime('10:00')
      setEventEndTime('11:00')
      setShowCreateForm(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create event')
    } finally {
      setCreating(false)
    }
  }

  const refreshEvents = async () => {
    try {
      const todaysEvents = await getTodaysEvents()
      setEvents(todaysEvents)
    } catch (err) {
      console.error('Failed to refresh events:', err)
    }
  }

  const handleDeleteEvent = async (eventId: string) => {
    if (!confirm('Are you sure you want to delete this event?')) {
      return
    }

    try {
      await deleteCalendarEvent(eventId)
      // Refresh the events list
      const todaysEvents = await getTodaysEvents()
      setEvents(todaysEvents)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event')
    }
  }

  const handlePromptSubmit = async () => {
    if (!prompt.trim()) {
      setError('Please enter a prompt')
      return
    }

    setProcessingPrompt(true)
    setError(null)
    setGeminiResponse(null)
    setCalendarActionsTaken([])

    try {
      // If authenticated, use calendar-aware processing
      if (isAuthenticated) {
        // Fetch current events for context
        const currentEvents = await getTodaysEvents()
        
        // Process prompt with Gemini to get calendar actions
        const geminiResponse: GeminiCalendarResponse = await processCalendarPrompt(prompt, currentEvents)
        
        // Show Gemini's message
        setGeminiResponse(geminiResponse.message)
        
        // Execute calendar actions
        const actionResults: string[] = []
        
        for (const action of geminiResponse.actions) {
          try {
            if (action.action === 'create') {
              if (!action.summary || !action.startDateTime || !action.endDateTime) {
                actionResults.push(`❌ Cannot create event: Missing required fields (summary, startDateTime, endDateTime)`)
                continue
              }
              
              await createCalendarEvent({
                summary: action.summary,
                description: action.description,
                startDateTime: action.startDateTime,
                endDateTime: action.endDateTime,
              })
              actionResults.push(`✅ Created event: "${action.summary}"`)
            } else if (action.action === 'update') {
              if (!action.eventId) {
                actionResults.push(`❌ Cannot update event: Event ID not found`)
                continue
              }
              
              const updateParams: Partial<CreateEventParams> = {}
              if (action.summary) updateParams.summary = action.summary
              if (action.description !== undefined) updateParams.description = action.description
              if (action.startDateTime) updateParams.startDateTime = action.startDateTime
              if (action.endDateTime) updateParams.endDateTime = action.endDateTime
              
              await updateCalendarEvent(action.eventId, updateParams)
              actionResults.push(`✅ Updated event: "${action.summary || 'event'}"`)
            } else if (action.action === 'delete') {
              if (!action.eventId) {
                actionResults.push(`❌ Cannot delete event: Event ID not found`)
                continue
              }
              
              await deleteCalendarEvent(action.eventId)
              actionResults.push(`✅ Deleted event`)
            }
          } catch (actionError) {
            actionResults.push(`❌ Failed to ${action.action} event: ${actionError instanceof Error ? actionError.message : 'Unknown error'}`)
          }
        }
        
        // Refresh events list after actions
        if (geminiResponse.actions.length > 0) {
          const updatedEvents = await getTodaysEvents()
          setEvents(updatedEvents)
        }
        
        setCalendarActionsTaken(actionResults)
      } else {
        // If not authenticated, just use regular Gemini prompt
        const response = await sendPromptToGemini(prompt)
        setGeminiResponse(response)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process prompt with Gemini')
    } finally {
      setProcessingPrompt(false)
    }
  }

  const formatEventTime = (event: CalendarEvent): string => {
    if (event.start.dateTime) {
      const start = new Date(event.start.dateTime)
      return start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    }
    if (event.start.date) {
      return 'All day'
    }
    return 'Time TBD'
  }

  return (
    <div className="container">
      <div className="prompt-section">
        <label htmlFor="prompt-input" className="prompt-label">
          Prompt
        </label>
        <textarea
          id="prompt-input"
          className="prompt-input"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Enter your prompt here... (e.g., 'Add a meeting tomorrow at 2pm', 'Delete the team meeting', 'Update my lunch appointment to 1pm')"
          rows={4}
          disabled={processingPrompt}
        />
        <button
          className="submit-prompt-button"
          onClick={handlePromptSubmit}
          disabled={processingPrompt || !prompt.trim()}
        >
          {processingPrompt ? 'Processing...' : 'Send to Gemini'}
        </button>
        {geminiResponse && (
          <div className="gemini-response">
            <h3>Gemini Response:</h3>
            <div className="response-content">{geminiResponse}</div>
          </div>
        )}
        {calendarActionsTaken.length > 0 && (
          <div className="calendar-actions">
            <h3>Calendar Actions:</h3>
            <ul className="actions-list">
              {calendarActionsTaken.map((action, index) => (
                <li key={index}>{action}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <button 
        className="integrate-button" 
        onClick={handleClick}
        disabled={loading}
      >
        {loading ? 'Loading...' : 'Integrate Gmail'}
      </button>

      {error && (
        <div className="error-message">
          <p>Error: {error}</p>
          <button onClick={() => setError(null)} className="close-error">×</button>
        </div>
      )}

      {isAuthenticated && (
        <div className="calendar-container">
          <div className="calendar-header">
            <h2>Today's Calendar Events</h2>
            <div className="header-buttons">
              <button 
                className="add-event-button"
                onClick={() => setShowCreateForm(!showCreateForm)}
              >
                {showCreateForm ? 'Cancel' : '+ Add Event'}
              </button>
              <button 
                className="refresh-button"
                onClick={refreshEvents}
                title="Refresh events"
              >
                ↻
              </button>
            </div>
          </div>

          {showCreateForm && (
            <form onSubmit={handleCreateEvent} className="event-form">
              <div className="form-group">
                <label htmlFor="eventTitle">Event Title *</label>
                <input
                  id="eventTitle"
                  type="text"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  required
                  placeholder="Meeting with team"
                />
              </div>

              <div className="form-group">
                <label htmlFor="eventDescription">Description</label>
                <textarea
                  id="eventDescription"
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  placeholder="Optional description"
                  rows={3}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="eventDate">Date *</label>
                  <input
                    id="eventDate"
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="eventStartTime">Start Time *</label>
                  <input
                    id="eventStartTime"
                    type="time"
                    value={eventStartTime}
                    onChange={(e) => setEventStartTime(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="eventEndTime">End Time *</label>
                  <input
                    id="eventEndTime"
                    type="time"
                    value={eventEndTime}
                    onChange={(e) => setEventEndTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button 
                type="submit" 
                className="submit-event-button"
                disabled={creating}
              >
                {creating ? 'Creating...' : 'Create Event'}
              </button>
            </form>
          )}

          {events.length > 0 && (
            <div className="events-list">
              {events.map((event) => (
                <div key={event.id} className="event-card">
                  <div className="event-content">
                    <div className="event-time">{formatEventTime(event)}</div>
                    <div className="event-title">{event.summary || 'No Title'}</div>
                    {event.description && (
                      <div className="event-description">{event.description}</div>
                    )}
                  </div>
                  <button
                    className="delete-event-button"
                    onClick={() => handleDeleteEvent(event.id)}
                    title="Delete event"
                  >
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          )}

          {events.length === 0 && !loading && !showCreateForm && (
            <div className="no-events">
              <p>No events scheduled for today.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default App

