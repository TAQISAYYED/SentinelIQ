# SentinelIQ - AI-Powered Predictive Maintenance System

**Smart monitoring and ML-driven failure prediction for proactive industrial maintenance.**

## :rocket: Demo / Preview

> Add product screenshots or demo GIFs in this section after deployment.

- Demo URL: `Coming Soon`
- Frontend Preview: `frontend/public/assets/preview.png`
- API Base URL: `http://localhost:8000/api/`

## :pushpin: Features

- :robot: **Predictive Maintenance** using machine telemetry (temperature, pressure, vibration)
- :satellite: **Real-Time Monitoring** of sensor streams and machine health
- :rotating_light: **Alert System** for `Normal`, `Warning`, and `Critical` states
- :page_facing_up: **Report Generation** in PDF/CSV formats for audits and analysis
- :bar_chart: **Dashboard Analytics** with charts and trend visualization
- :globe_with_meridians: **Landing Page** with product overview and platform value proposition

## :building_construction: Tech Stack

### Frontend

- React.js
- Chart.js / Recharts
- Modular CSS

### Backend

- Django
- Django REST Framework (DRF)

### Machine Learning

- Scikit-learn (classification model)
- Input features: temperature, pressure, vibration
- Output classes: `Normal`, `Warning`, `Critical`

## :chart_with_upwards_trend: How It Works

```text
Sensor Data -> Django REST API -> ML Model Inference -> State Prediction
-> Alert Triggering -> Dashboard Visualization -> PDF/CSV Report Export
```

### Pipeline Summary

1. Sensor data is collected from industrial machines.
2. Django backend validates and stores incoming telemetry.
3. ML model processes features and predicts machine state.
4. Alert module raises warnings for risk thresholds.
5. Frontend dashboard displays live metrics and prediction trends.
6. Reports are generated for operational and maintenance teams.

## :camera_flash: Screenshots

### Landing Page

![Landing Page Screenshot](assets/screenshots/landing-page.png)

### Dashboard

![Dashboard Screenshot](assets/screenshots/dashboard.png)

### Charts

![Charts Screenshot](assets/screenshots/charts.png)

### Reports

![Reports Screenshot](assets/screenshots/reports.png)

## :gear: Installation Guide

### Prerequisites

- Python 3.10+
- Node.js 18+
- npm 9+

### Backend Setup (Django)

```bash
cd backend
python -m venv venv
# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Backend runs at: `http://127.0.0.1:8000/`

### Frontend Setup (React)

```bash
cd frontend
npm install
npm start
```

Frontend runs at: `http://localhost:3000/`

## :electric_plug: API Endpoints (Basic)

| Endpoint | Method | Description |
|---|---|---|
| `/predict` | `POST` | Predict machine state from sensor input |
| `/alerts` | `GET` | Fetch active and historical alerts |
| `/reports` | `GET` / `POST` | Generate or retrieve PDF/CSV reports |

> Base path may be prefixed as `/api/` depending on backend routing.

## :chart_with_upwards_trend: Future Improvements

- Real-time IoT integration via MQTT/Kafka
- Cloud deployment (AWS/Azure/GCP) with scalable architecture
- Advanced ML models (ensemble/deep learning) and drift monitoring
- Role-based access control and multi-plant support

## :handshake: Contribution

Contributions are welcome and appreciated.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m "Add your feature"`)
4. Push to your branch (`git push origin feature/your-feature`)
5. Open a Pull Request

## :scroll: License

This project is licensed under the **MIT License**.

## :man_technologist: Author

**Sayyed Taqi**  
GitHub: [https://github.com/sayyedtaqi](https://github.com/sayyedtaqi)

## :star: Support

If this project helps you, please consider giving it a star on GitHub.
