# CareerPilot — Fresher Job Search & ATS Assistant

A lightweight React + Flask project for Indian fresher job searches, resume keyword checks, and application tracking.

## Requirements
- Python 3.10+
- Node.js 18+

## Run on Windows

### 1. Backend
Open a terminal in `CareerPilot_Job_Bot\backend`:

```powershell
py -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

The backend runs at `http://127.0.0.1:5000`.

### 2. Frontend
Open a second terminal in `CareerPilot_Job_Bot\frontend`:

```powershell
npm install
npm run dev
```

Open the local URL shown by Vite (normally `http://localhost:5173`).

## Included features
- Job search using the public Arbeitnow job-board API, with keyword, location, and work-mode filters.
- Fresher-oriented role keywords (Python, backend, software, data and IT).
- PDF/DOCX resume upload and basic ATS keyword comparison against a pasted job description.
- Saved profile details in SQLite.
- Application tracker with editable status.
- Apply links open the employer/job source page. The app does not bypass logins, CAPTCHAs, or site restrictions and does not falsely claim that an external application was submitted.

## Important notes
- Job availability and API coverage vary. Arbeitnow may not return enough India-based fresher roles for every search. No sample/fake jobs are inserted.
- The ATS score is a simple keyword-coverage estimate, not an official ATS result or a guarantee of selection.
- External applications must be reviewed and submitted on the employer's website. Tracker entries are marked `Interested` until you update them.
- This starter uses a free public API and does not require paid API keys.

## Project structure
```text
CareerPilot_Job_Bot/
  backend/
    app.py
    requirements.txt
  frontend/
    index.html
    package.json
    vite.config.js
    src/
      main.jsx
      App.jsx
      styles.css
```
