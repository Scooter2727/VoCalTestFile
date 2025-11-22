// Google OAuth and Calendar API configuration
// Replace CLIENT_ID with your actual Google OAuth Client ID
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || 'YOUR_CLIENT_ID_HERE';
const API_KEY = import.meta.env.VITE_GOOGLE_API_KEY || 'YOUR_API_KEY_HERE';
const DISCOVERY_DOCS = ['https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest'];
const SCOPES = 'https://www.googleapis.com/auth/calendar';

declare global {
  interface Window {
    gapi: any;
    google: any;
  }
}

export interface CalendarEvent {
  id: string;
  summary: string;
  start: {
    dateTime?: string;
    date?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
  };
  description?: string;
}

let tokenClient: any;
let isGapiLoaded = false;
let isGsiLoaded = false;

export const initGoogleAPI = async (): Promise<void> => {
  return new Promise((resolve) => {
    if (window.gapi && window.google) {
      isGapiLoaded = true;
      isGsiLoaded = true;
      tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPES,
        callback: () => {}, // Will be set in signIn
      });
      window.gapi.load('client', async () => {
        await window.gapi.client.init({
          apiKey: API_KEY,
          discoveryDocs: DISCOVERY_DOCS,
        });
        resolve();
      });
      return;
    }

    const checkGapi = setInterval(() => {
      if (window.gapi && !isGapiLoaded) {
        isGapiLoaded = true;
        window.gapi.load('client', async () => {
          await window.gapi.client.init({
            apiKey: API_KEY,
            discoveryDocs: DISCOVERY_DOCS,
          });
          if (isGsiLoaded) {
            clearInterval(checkGapi);
            clearInterval(checkGsi);
            resolve();
          }
        });
      }
    }, 100);

    const checkGsi = setInterval(() => {
      if (window.google && !isGsiLoaded) {
        isGsiLoaded = true;
        tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPES,
          callback: () => {}, // Will be set in handleAuthClick
        });
        if (isGapiLoaded) {
          clearInterval(checkGapi);
          clearInterval(checkGsi);
          resolve();
        }
      }
    }, 100);
  });
};

export const signIn = async (): Promise<void> => {
  if (!isGapiLoaded || !isGsiLoaded) {
    await initGoogleAPI();
  }

  return new Promise((resolve, reject) => {
    tokenClient.callback = async (response: any) => {
      if (response.error) {
        reject(new Error(response.error));
        return;
      }
      
      // Set the token in gapi.client
      window.gapi.client.setToken(response);
      resolve();
    };

    if (window.gapi.client.getToken() === null) {
      tokenClient.requestAccessToken({ prompt: 'consent' });
    } else {
      tokenClient.requestAccessToken({ prompt: '' });
    }
  });
};

export const signOut = (): void => {
  const token = window.gapi.client.getToken();
  if (token !== null) {
    window.google.accounts.oauth2.revoke(token.access_token);
    window.gapi.client.setToken('');
  }
};

export const isSignedIn = (): boolean => {
  return window.gapi?.client?.getToken() !== null;
};

export const getTodaysEvents = async (): Promise<CalendarEvent[]> => {
  const today = new Date();
  const startOfDay = new Date(today);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(today);
  endOfDay.setHours(23, 59, 59, 999);

  try {
    const response = await window.gapi.client.calendar.events.list({
      calendarId: 'primary',
      timeMin: startOfDay.toISOString(),
      timeMax: endOfDay.toISOString(),
      showDeleted: false,
      singleEvents: true,
      maxResults: 50,
      orderBy: 'startTime',
    });

    return response.result.items || [];
  } catch (error) {
    console.error('Error fetching calendar events:', error);
    throw error;
  }
};

export interface CreateEventParams {
  summary: string;
  description?: string;
  startDateTime: string; // ISO format: "2024-01-15T10:00:00"
  endDateTime: string;   // ISO format: "2024-01-15T11:00:00"
}

export const createCalendarEvent = async (params: CreateEventParams): Promise<CalendarEvent> => {
  try {
    const response = await window.gapi.client.calendar.events.insert({
      calendarId: 'primary',
      resource: {
        summary: params.summary,
        description: params.description || '',
        start: {
          dateTime: params.startDateTime,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        end: {
          dateTime: params.endDateTime,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      },
    });

    return response.result;
  } catch (error) {
    console.error('Error creating calendar event:', error);
    throw error;
  }
};

export const updateCalendarEvent = async (eventId: string, params: Partial<CreateEventParams>): Promise<CalendarEvent> => {
  try {
    const resource: any = {};
    
    if (params.summary) resource.summary = params.summary;
    if (params.description !== undefined) resource.description = params.description || '';
    if (params.startDateTime) {
      resource.start = {
        dateTime: params.startDateTime,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };
    }
    if (params.endDateTime) {
      resource.end = {
        dateTime: params.endDateTime,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };
    }

    const response = await window.gapi.client.calendar.events.patch({
      calendarId: 'primary',
      eventId: eventId,
      resource: resource,
    });

    return response.result;
  } catch (error) {
    console.error('Error updating calendar event:', error);
    throw error;
  }
};

export const deleteCalendarEvent = async (eventId: string): Promise<void> => {
  try {
    await window.gapi.client.calendar.events.delete({
      calendarId: 'primary',
      eventId: eventId,
    });
  } catch (error) {
    console.error('Error deleting calendar event:', error);
    throw error;
  }
};

