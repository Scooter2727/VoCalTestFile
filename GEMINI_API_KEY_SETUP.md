# How to Get Gemini API Key from Google Cloud Console

This guide will walk you through getting a Gemini API key from Google Cloud Console.

## Prerequisites

- A Google account
- Access to Google Cloud Console

## Step 1: Go to Google Cloud Console

1. Open your web browser and navigate to [Google Cloud Console](https://console.cloud.google.com/)
2. Sign in with your Google account if you're not already signed in

## Step 2: Create or Select a Project

1. At the top of the page, click on the project dropdown (it may say "Select a project" or show a project name)
2. If you already have a project, select it from the list
3. If you need to create a new project:
   - Click "New Project"
   - Enter a project name (e.g., "Gemini Calendar Integration")
   - Optionally select an organization
   - Click "Create"
   - Wait for the project to be created (it may take a few seconds)

## Step 3: Enable the Generative Language API

1. In the Google Cloud Console, click on the hamburger menu (☰) in the top left corner
2. Navigate to **APIs & Services** > **Library**
3. In the search bar, type "Generative Language API" or "Gemini API"
4. Click on **"Generative Language API"** from the results
5. Click the **"Enable"** button
6. Wait for the API to be enabled (this may take a minute)

## Step 4: Create an API Key

1. In the Google Cloud Console, click on the hamburger menu (☰) in the top left corner
2. Navigate to **APIs & Services** > **Credentials**
3. At the top of the page, click **"+ CREATE CREDENTIALS"**
4. From the dropdown menu, select **"API key"**
5. Your API key will be created and displayed in a popup dialog
6. **IMPORTANT:** Copy the API key immediately - you won't be able to see it again after closing the dialog!

## Step 5: (Recommended) Restrict Your API Key

It's a good security practice to restrict your API key:

1. In the API key popup, click **"Restrict key"** (or click on the API key name in the Credentials page)
2. Under **"API restrictions"**, select **"Restrict key"**
3. Check the box next to **"Generative Language API"** (and any other APIs you need)
4. Under **"Application restrictions"**, you can optionally restrict by:
   - **HTTP referrers (web sites)**: Add `http://localhost:5173/*` for local development
   - **IP addresses**: Add your server's IP if deploying
5. Click **"Save"** at the bottom

## Step 6: Add the API Key to Your Project

1. Open the `.env` file in your project root directory
2. Add the following line (or update it if it already exists):
   ```
   VITE_GEMINI_API_KEY=your_api_key_here
   ```
3. Replace `your_api_key_here` with the actual API key you copied in Step 4
4. Save the file

**Important Notes:**
- Don't add quotes around the API key value
- Don't commit the `.env` file to version control (it should already be in `.gitignore`)
- The API key should look something like: `AIzaSyABC123XYZ789...`

## Step 7: Restart Your Development Server

After adding the API key to your `.env` file:

1. Stop your development server (press `Ctrl+C` in the terminal where it's running)
2. Start it again with:
   ```bash
   npm run dev
   ```

## Step 8: Test the Integration

1. Open your app in the browser (usually `http://localhost:5173`)
2. Type a prompt in the prompt text area
3. Click "Send to Gemini"
4. You should see a response from Gemini appear below the button

## Troubleshooting

### Error: "Gemini API key not configured"
- Make sure you've added `VITE_GEMINI_API_KEY` to your `.env` file
- Make sure you've restarted the development server after adding the key
- Check that the key doesn't have extra spaces or quotes

### Error: "API key not valid" or 403/401 errors
- Verify that the Generative Language API is enabled in your Google Cloud project
- Check that your API key isn't expired or deleted
- If you restricted the API key, make sure the restrictions allow your usage

### Error: "Quota exceeded" or "Rate limit exceeded"
- You may have hit the free tier limits
- Check your API usage in Google Cloud Console under **APIs & Services** > **Dashboard**
- Consider upgrading to a paid plan if you need higher limits

## Free Tier Limits

The Gemini API has a free tier with the following limits:
- 60 requests per minute (RPM)
- 1,500 requests per day (RPD)

These limits should be sufficient for development and testing.

## Security Best Practices

1. **Never commit your API key to version control** - Always keep it in `.env` which should be in `.gitignore`
2. **Restrict your API key** - Limit it to specific APIs and applications
3. **Rotate keys regularly** - Create new keys if you suspect one has been compromised
4. **Use environment variables** - Never hardcode API keys in your source code
5. **Monitor usage** - Regularly check your API usage in Google Cloud Console

## Additional Resources

- [Google AI Studio](https://makersuite.google.com/) - Alternative way to get API keys
- [Gemini API Documentation](https://ai.google.dev/docs)
- [Google Cloud Console](https://console.cloud.google.com/)
- [API Key Best Practices](https://cloud.google.com/docs/authentication/api-keys)

## Need Help?

If you encounter any issues:
1. Check the error message in the browser console (F12)
2. Verify your API key is correct in the `.env` file
3. Make sure the Generative Language API is enabled in your project
4. Check your Google Cloud Console for any usage restrictions or errors

