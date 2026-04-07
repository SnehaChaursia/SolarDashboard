# Solar Robot Monitoring Dashboard

A beginner-friendly full-stack project that simulates an IoT solar robot and uses AI anomaly detection.

## ScreenShots
<img width="1911" height="1002" alt="Screenshot from 2026-04-07 08-40-48" src="https://github.com/user-attachments/assets/3bb679ef-7780-43cf-9205-494019681fb1" />
<img width="1167" height="452" alt="Screenshot from 2026-04-07 08-41-01" src="https://github.com/user-attachments/assets/96d4e4ed-a416-4ed7-9c21-6578ff81a400" />




## Tech Stack

- Frontend: React
- Backend: Node.js + Express
- Machine Learning: Python + Scikit-learn (Isolation Forest)
- Communication: REST APIs

## Project Structure

```
project/
 ├── backend/
 ├── frontend/
 ├── ml-model/
```

## Features

- `GET /data`: Returns random robot sensor values (`battery`, `dust`, `output`) from 0 to 100
- `GET /predict`: Runs Python model and returns `prediction` (`1` normal, `-1` anomaly)
- Dashboard UI shows live sensor cards and AI status alert
- Auto-refresh every 4 seconds

## Setup and Run

### 1) Install Backend Dependencies

```bash
cd backend
npm install
```

### 2) Install Frontend Dependencies

```bash
cd ../frontend
npm install
```

### 3) Set Up Python Model Environment

```bash
cd ../ml-model
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

### 4) Run Backend

```bash
cd ../backend
npm start
```

Backend runs at: `http://localhost:5000`

### 5) Run Frontend (new terminal)

```bash
cd frontend
npm run dev
```

Frontend runs at: `http://localhost:5173`

## API Examples

```bash
curl http://localhost:5000/data
curl "http://localhost:5000/predict?battery=80&dust=20&output=85"
```
