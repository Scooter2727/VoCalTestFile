import { GoogleGenerativeAI } from '@google/generative-ai';
import type { CalendarEvent } from './googleAuth';

// Get Gemini API Key from environment variables
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || 'YOUR_GEMINI_API_KEY_HERE';

let genAI: GoogleGenerativeAI | null = null;

// Initialize Gemini AI
export const initGemini = () => {
  if (!genAI && GEMINI_API_KEY !== 'YOUR_GEMINI_API_KEY_HERE' && GEMINI_API_KEY) {
    genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
  }
  return genAI;
};

export interface CalendarAction {
  action: 'create' | 'update' | 'delete';
  eventId?: string; // Required for update and delete
  summary?: string;
  description?: string;
  startDateTime?: string; // ISO format
  endDateTime?: string; // ISO format
  originalQuery?: string; // The user's original query for context
}

export interface GeminiCalendarResponse {
  actions: CalendarAction[];
  message: string; // Human-readable response
}

// Format calendar events for Gemini context
const formatEventsForContext = (events: CalendarEvent[]): string => {
  if (events.length === 0) {
    return 'No calendar events found for today.';
  }

  return events.map((event, index) => {
    const start = event.start.dateTime 
      ? new Date(event.start.dateTime).toLocaleString()
      : event.start.date || 'All day';
    return `${index + 1}. Event ID: ${event.id}
   Title: ${event.summary || 'No Title'}
   Time: ${start}
   Description: ${event.description || 'No description'}
   `;
  }).join('\n');
};

// Send prompt to Gemini with calendar context and get structured actions
export const processCalendarPrompt = async (
  prompt: string,
  events: CalendarEvent[]
): Promise<GeminiCalendarResponse> => {
  if (!prompt.trim()) {
    throw new Error('Prompt cannot be empty');
  }

  const ai = initGemini();
  
  if (!ai) {
    throw new Error('Gemini API key not configured. Please add VITE_GEMINI_API_KEY to your .env file.');
  }

  // Format current events for context
  const eventsContext = formatEventsForContext(events);

  // Create a structured prompt for Gemini
  const systemPrompt = `You are a calendar assistant. Analyze the user's request and current calendar events, then provide calendar actions in JSON format.

Current calendar events for today:
${eventsContext}

User's request: "${prompt}"

Based on the user's request, determine if they want to:
1. CREATE a new event - provide summary, description, startDateTime, endDateTime
2. UPDATE an existing event - provide eventId (match by title or description), and fields to update
3. DELETE an event - provide eventId (match by title or description)

Respond with ONLY a valid JSON object in this exact format (no markdown, no code blocks, just raw JSON):
{
  "actions": [
    {
      "action": "create|update|delete",
      "eventId": "string (required for update/delete)",
      "summary": "string (required for create, optional for update)",
      "description": "string (optional)",
      "startDateTime": "ISO 8601 format like 2024-12-25T10:00:00 (required for create, optional for update)",
      "endDateTime": "ISO 8601 format like 2024-12-25T11:00:00 (required for create, optional for update)"
    }
  ],
  "message": "A brief, friendly message explaining what will be done"
}

Rules:
- Parse dates/times from natural language (e.g., "tomorrow at 3pm", "next Monday at 2:00")
- Use today's date as context: ${new Date().toISOString().split('T')[0]}
- For DELETE, you can infer eventId from event titles/descriptions if user mentions them
- For UPDATE, only include fields that the user wants to change
- If the request doesn't involve calendar actions, return an empty actions array and explain in the message
- Return ONLY valid JSON, no additional text or formatting`;

  const modelNames = [
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-1.5-pro',
    'gemini-1.5-flash',
    'gemini-pro'
  ];

  let lastError: any = null;

  for (const modelName of modelNames) {
    try {
      const model = ai.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(systemPrompt);
      const response = await result.response;
      let text = response.text().trim();

      // Remove markdown code blocks if present
      text = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();

      // Parse JSON response
      const parsed: GeminiCalendarResponse = JSON.parse(text);

      // Validate response structure
      if (!parsed.actions || !Array.isArray(parsed.actions)) {
        throw new Error('Invalid response format: missing actions array');
      }

      // Validate each action
      for (const action of parsed.actions) {
        if (!['create', 'update', 'delete'].includes(action.action)) {
          throw new Error(`Invalid action type: ${action.action}`);
        }
        
        if ((action.action === 'update' || action.action === 'delete') && !action.eventId) {
          // Try to find eventId from summary if provided
          if (action.summary) {
            const matchingEvent = events.find(e => 
              e.summary?.toLowerCase().includes(action.summary!.toLowerCase()) ||
              action.summary!.toLowerCase().includes(e.summary?.toLowerCase() || '')
            );
            if (matchingEvent) {
              action.eventId = matchingEvent.id;
            }
          }
          
          if (!action.eventId) {
            throw new Error(`Event ID required for ${action.action} action`);
          }
        }
      }

      return parsed;
    } catch (error: any) {
      lastError = error;
      console.log(`Tried model "${modelName}": ${error.message}`);
      
      // If it's a JSON parse error or validation error, try the next model
      if (error?.message?.includes('not found') || error?.message?.includes('404')) {
        continue;
      }
      
      // If it's a JSON parsing error, try once more with cleaned response
      if (error.name === 'SyntaxError' || error.message?.includes('JSON')) {
        console.error('JSON parsing error, trying to clean response...');
        continue;
      }
      
      // For other errors, throw immediately
      if (!error?.message?.includes('not found') && !error?.message?.includes('404')) {
        throw new Error(`Error processing calendar prompt: ${error.message}`);
      }
      
      continue;
    }
  }

  throw new Error(
    `Unable to process calendar prompt. ` +
    `Last error: ${lastError?.message || 'Unknown error'}`
  );
};

