# AgriPulse — Smart Agriculture Management Website

Full-stack Smart Agriculture Management platform built with **React.js + Tailwind CSS** (`frontend/`), **FastAPI (Python)** (`backend/`), and **MongoDB**.

## Integrated APIs
1. **Open-Meteo** — Global location geocoding, current weather & soil moisture, 24-hour trend, and 7-day forecast with FAO ET₀ evapotranspiration.
2. **ISRIC SoilGrids v2.0** — Multi-depth soil profile (`0-5cm`, `5-15cm`, `15-30cm`) including pH, Soil Organic Carbon, Total Nitrogen, CEC, Bulk Density, and USDA texture classification.
3. **NASA POWER (AG Community)** — Historical agroclimatic monitoring (temperature range, corrected precipitation, solar irradiance, relative humidity, growing degree days).
4. **Google Gemini API (`google-genai`)** — Location-aware crop recommendations and an interactive AI farming assistant grounded in live telemetry.

---

## Project Structure
```text
├── backend/
│   ├── app/
│   │   ├── config.py
│   │   ├── db.py
│   │   ├── main.py
│   │   ├── models.py
│   │   ├── routes/
│   │   │   ├── agriculture.py
│   │   │   ├── ai.py
│   │   │   ├── farms.py
│   │   │   └── health.py
│   │   └── services/
│   │       ├── gemini_advisor.py
│   │       ├── nasa_power.py
│   │       ├── open_meteo.py
│   │       └── soilgrids.py
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── public/favicon.svg
    ├── src/
    │   ├── api/client.js
    │   ├── components/
    │   │   ├── AiChatbotPanel.jsx
    │   │   ├── ClimatePanel.jsx
    │   │   ├── CropRecommendationsPanel.jsx
    │   │   ├── LocationBar.jsx
    │   │   ├── OverviewKpis.jsx
    │   │   ├── SaveFarmDialog.jsx
    │   │   ├── SoilPanel.jsx
    │   │   └── WeatherPanel.jsx
    │   ├── App.jsx
    │   ├── index.css
    │   └── main.jsx
    ├── .env.example
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## Setup & Running Locally

### 1. Backend (FastAPI + MongoDB)
1. Configure `backend/.env` (copy from `backend/.env.example`):
   - `MONGODB_URI`: your local or MongoDB Atlas connection string (default: `mongodb://localhost:27017`)
   - `GEMINI_API_KEY`: your Google Gemini API key
2. Create/activate the virtual environment and start FastAPI:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
   ```
   API docs will be available at `http://localhost:8000/docs`.

### 2. Frontend (React + Vite + Tailwind CSS)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

