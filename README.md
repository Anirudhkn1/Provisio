# Provisio

Demand, stock and expiry help for kirana shops, with an AI business advisor.

- **Website + app** (React, Vite): landing page, order list, expiry guard, AI camera entry for new items, and the **Provisio Advisor** chatbot.
- **Provisio Advisor** (Google Gemini): answers like a retail business expert. For every question it receives:
  - your shop's stock, daily sales, weekly sales trend and expiry dates,
  - the **7-day weather forecast** for your town ([Open-Meteo](https://open-meteo.com), no key needed),
  - the **festival and holiday calendar** for the next 45 days (Google's public India holiday calendar, no key needed),
  - **live Google Search** when your Gemini plan allows it. If it does not, the advisor quietly falls back to the signals above and says so.

  It can also suggest order changes, which appear as an "Add to order" button. Nothing changes until the owner presses it.
- **Serverless API** in `/api` keeps the Gemini key on the server. The browser never sees it.

> The demo uses made-up sample stock ("Ramesh Stores"). Advice is a guide, not a guarantee.

## Run it locally

```bash
npm install
cp .env.example .env      # then put your key in .env
npm run dev               # http://localhost:5173
```

Get a free key at <https://aistudio.google.com/apikey>. `npm run dev` runs the files in `/api` inside the Vite dev server, so it behaves like the deployed site.

## Deploy on Vercel

1. Push this folder to a GitHub repository (see below).
2. In Vercel choose **Add New > Project**, import the repository. Vercel detects Vite; `vercel.json` already sets the build and function settings.
3. Under **Environment Variables** add `GEMINI_API_KEY` (all environments), then deploy.
4. Open `https://<your-site>/api/health`. It should say `"geminiKeyConfigured": true`.

Optional variables: `GEMINI_MODEL` (model to try first) and `GEMINI_SEARCH=off` (never attempt Google Search grounding).

### First push to GitHub

```bash
git init
git add .
git status                # check that .env is NOT listed
git commit -m "Provisio website with Gemini advisor"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

## How it is built

```
api/
  chat.js        advisor endpoint (Gemini + weather + festivals + optional Google Search)
  scan.js        reads a product photo (name, size, printed expiry date)
  health.js      reports whether the key is configured (never reveals it)
  _lib/          Gemini client, request guard, weather/holiday signals, advisor prompt
src/
  landing.jsx    website
  main.jsx       app shell, routes (#/ is the website, #/app/<tab> is the app)
  advisor.jsx    chatbot screen and chat state
  trends.js      sales-trend maths and the shop snapshot sent to the advisor
  store.js       sample stock, order list and expiry logic
```

## Keeping the key safe

- `.env` is git-ignored. Never commit a key; put it in Vercel's environment settings.
- The API only accepts same-origin JSON POSTs and rate-limits each visitor (12 chat and 8 scan requests a minute). On serverless the limit is per warm instance, so treat it as a speed bump, not a guarantee.
- A public site can still spend your Gemini quota. For a real launch, set a quota or budget alert on the key in Google AI Studio, and add sign-in before opening the advisor to the public.
- Shop data is sent to Gemini only to answer the question and is not stored by this app.
