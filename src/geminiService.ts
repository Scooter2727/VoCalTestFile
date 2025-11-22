import { GoogleGenerativeAI } from '@google/generative-ai';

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

// Send a prompt to Gemini and get a response
export const sendPromptToGemini = async (prompt: string): Promise<string> => {
  if (!prompt.trim()) {
    throw new Error('Prompt cannot be empty');
  }

  const ai = initGemini();
  
  if (!ai) {
    throw new Error('Gemini API key not configured. Please add VITE_GEMINI_API_KEY to your .env file.');
  }

  // Try different model names in order of preference
  // Updated models as of November 2024: gemini-2.5-flash and gemini-2.5-pro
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
      // Get the generative model
      const model = ai.getGenerativeModel({ model: modelName });

      // Generate content from prompt
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      return text;
    } catch (error: any) {
      lastError = error;
      console.log(`Tried model "${modelName}": ${error.message}`);
      
      // If it's not a "model not found" error, throw it immediately
      if (!error?.message?.includes('not found') && !error?.message?.includes('404')) {
        throw error;
      }
      
      // Otherwise, continue to next model
      continue;
    }
  }

  // If all models failed, throw a helpful error
  console.error('All model attempts failed. Last error:', lastError);
  throw new Error(
    `Unable to find a working Gemini model. ` +
    `Tried: ${modelNames.join(', ')}. ` +
    `Please check available models at: https://ai.google.dev/models ` +
    `or verify your API key and permissions. ` +
    `Last error: ${lastError?.message || 'Unknown error'}`
  );
};

