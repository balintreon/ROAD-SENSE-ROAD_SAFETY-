<img width="1600" height="1204" alt="PHOTO-2026-12-20-16-29-57" src="https://github.com/user-attachments/assets/74656d4d-8695-4b51-8685-6ea350d9c260" />
<img width="1111" height="679" alt="PHOTO-2026-12-20-16-32-49" src="https://github.com/user-attachments/assets/318280e3-a07d-4da9-a7e2-49c757026eae" />
<img width="1294" height="888" alt="PHOTO-2026-12-20-16-38-19" src="https://github.com/user-attachments/assets/00af2e88-707d-49f7-a6bd-4a20b6b63130" />
# 🚗 ROAD SENSE
### Smart Road Damage Detection and Reporting System

**Detect. Report. Improve.**

Road Sense is an IoT-powered intelligent road safety and monitoring system designed to detect potholes and abnormal road conditions in real time. By combining vehicle-mounted sensors, GPS tracking, and a web-based monitoring platform, the system aims to identify road surface irregularities, classify detected events, and report their geographical locations.

Unlike conventional camera-based road monitoring approaches, Road Sense focuses on sensor-based detection, eliminating the dependency on cameras and computer vision for identifying road disturbances.

The goal is to make road condition monitoring more accessible, cost-effective, and scalable while contributing towards safer and smarter transportation infrastructure.

---

## 📌 Table of Contents

- [Problem Statement](#-problem-statement)
- [Our Solution](#-our-solution)
- [How It Works](#-how-it-works)
- [Key Features](#-key-features)
- [System Architecture](#-system-architecture)
- [Hardware Components](#-hardware-components)
- [Technology Stack](#-technology-stack)
- [Project Structure](#-project-structure)
- [Installation and Setup](#-installation-and-setup)
- [Applications](#-applications)
- [Future Enhancements](#-future-enhancements)
- [Contributing](#-contributing)

---

## 🚧 Problem Statement

Poor road conditions, particularly potholes and uneven surfaces, pose significant challenges to road safety and transportation efficiency.

Traditional road inspection methods often require manual surveys, periodic inspections, or expensive camera-based monitoring systems. These approaches can make continuous road condition monitoring difficult.

Some of the major challenges include:

- Delayed identification and reporting of potholes.
- Lack of real-time road condition information.
- Difficulty in identifying and geographically locating damaged road sections.
- Dependence on manual inspection processes.
- Limited availability of accessible road condition monitoring systems.

There is a need for an intelligent, automated, and scalable solution capable of detecting road abnormalities while vehicles travel through different locations.

## 💡 Our Solution

Road Sense introduces an IoT-based road damage detection and reporting system that uses sensors installed inside a vehicle to monitor road surface disturbances.

The system collects acceleration, vibration, and geographical location data while the vehicle is moving. These readings are processed to identify abnormal road conditions and distinguish between different types of road disturbances.

Detected events are transmitted to a backend server, where classification and data processing take place. The processed information is then made available through a web-based dashboard for monitoring and analysis.

**The key innovation is sensor-based road condition detection without relying on cameras or computer vision.**

---

## ⚙️ How It Works

The Road Sense system follows a connected workflow:

**1. Sensor Data Collection**

The ESP32 microcontroller continuously collects motion and vibration readings using the MPU6050 and SW-420 sensors.

**2. Road Disturbance Detection**

The system monitors changes in acceleration and vibration to identify potential road abnormalities.

**3. Event Classification**

Collected sensor information is processed to distinguish between potholes, speed breakers, and other abnormal road disturbances using the backend classification logic.

**4. GPS Location Tracking**

The NEO-6M GPS module captures geographical coordinates associated with detected events.

**5. Data Transmission**

The ESP32 communicates with the backend server over Wi-Fi and transmits sensor readings and detected events.

**6. Backend Processing**

The backend handles incoming data, event classification, database operations, device communication, and application services.

**7. Dashboard Monitoring**

The frontend dashboard presents road condition information, sensor data, detected events, and their geographical locations for monitoring.

---

## ✨ Key Features

| Feature | Description |
|---|---|
| Real-Time Detection | Identifies abnormal road disturbances using IoT sensors. |
| Pothole Detection | Detects potential potholes through acceleration and vibration patterns. |
| Speed Breaker Identification | Differentiates speed breakers from sudden road disturbances. |
| GPS Tracking | Associates detected events with geographical coordinates. |
| Live Sensor Monitoring | Collects and displays sensor information. |
| Interactive Dashboard | Provides a centralized interface for road condition monitoring. |
| Admin Authentication | Provides controlled access to administrative functionalities. |
| Automated Email Alerts | Supports notifications for detected road events. |
| Offline Event Handling | Supports temporary event buffering during connectivity interruptions. |
| Road Condition Reporting | Organizes detected events for monitoring and further analysis. |

---

## 🏗️ System Architecture

Road Sense consists of three primary layers:

### 1. Hardware Layer

The vehicle-mounted hardware collects physical road condition data through motion and vibration sensors.

### 2. Backend Layer

The backend receives sensor information, processes detection events, handles classification, manages database operations, and provides APIs for the frontend.

### 3. Frontend Layer

The web application provides an interface for administrators to monitor sensor readings, view detected events, and access road condition information.

### Data Flow

```text
       VEHICLE MOVEMENT
              |
              v
       ESP32 MICROCONTROLLER
              |
       +------+------+
       |             |
       v             v
    MPU6050       SW-420
       |             |
       +------+------+
              |
              v
       ROAD DISTURBANCE
          DETECTION
              |
              v
        GPS LOCATION
          TRACKING
              |
              v
         WI-FI DATA
        TRANSMISSION
              |
              v
        BACKEND SERVER
              |
       +------+------+
       |             |
       v             v
    CLASSIFIER    DATABASE
       |             |
       +------+------+
              |
              v
        WEB DASHBOARD
              |
              v
       ROAD MONITORING
```

---

## 🔌 Hardware Components

| Component | Purpose |
|---|---|
| ESP32 Development Board | Main microcontroller responsible for sensor interfacing and communication. |
| MPU6050 | Measures acceleration and angular motion. |
| SW-420 Vibration Sensor | Detects mechanical vibrations and disturbances. |
| NEO-6M GPS Module | Provides geographical location information. |
| Breadboard | Used for prototyping and circuit connections. |
| Jumper Wires | Establish electrical connections between components. |

### Why These Components?

- **ESP32:** Provides processing capabilities and built-in Wi-Fi connectivity.
- **MPU6050:** Captures acceleration changes that help identify road disturbances.
- **SW-420:** Provides additional vibration information.
- **NEO-6M:** Enables geographical mapping of detected road events.

---

## 💻 Technology Stack

### Frontend
- React.js
- Vite
- JavaScript
- HTML5
- CSS3

### Backend
- Node.js
- Express.js
- JavaScript

### Database
- MongoDB

### Hardware and Embedded Systems
- ESP32
- Arduino IDE
- MPU6050
- SW-420
- NEO-6M GPS

### Development and Deployment
- Git and GitHub
- Visual Studio Code
- Vercel
- REST APIs
- Wi-Fi Communication

---

## 📂 Project Structure

```text
ROAD-SENSE/
│
├── frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vite.config.ts
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── sockets/
│   │   └── utils/
│   │
│   ├── scripts/
│   ├── tests/
│   ├── package.json
│   └── .env.example
│
├── firmware/
│   └── RoadSense/
│
├── docs/
│
└── README.md
```

---

## 🚀 Installation and Setup

### Prerequisites

Make sure the following are installed:

- Node.js and npm
- Git
- Visual Studio Code
- Arduino IDE
- MongoDB connection

### 1. Clone the Repository

```bash
git clone https://github.com/balintreon/ROAD-SENSE-ROAD_SAFETY-.git
```

```bash
cd ROAD-SENSE-ROAD_SAFETY-
```

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open the local development URL displayed in your terminal.

### 3. Backend Setup

Open another terminal:

```bash
cd backend
npm install
```

Configure the backend environment variables using the provided `.env.example` file.

Create your own `.env` file and configure the required database connection, authentication secrets, and application settings.

Start the backend using the development script configured in `package.json`.

### 4. Hardware Setup

1. Connect the ESP32 to the MPU6050.
2. Connect the SW-420 vibration sensor.
3. Connect the NEO-6M GPS module.
4. Configure the required Wi-Fi and backend connection details in the firmware.
5. Upload the firmware using Arduino IDE.
6. Verify sensor readings and device communication.

---

## 🌍 Applications

Road Sense has potential applications in:

- Smart city infrastructure monitoring.
- Municipal road maintenance.
- Road damage identification.
- Transportation and fleet management.
- Public road safety initiatives.
- Infrastructure condition assessment.

---

## 🔮 Future Enhancements

Road Sense can be further expanded with:

- **Crowdsourced Road Monitoring:** Combine road condition reports from multiple vehicles.
- **Road Damage Heatmaps:** Visualize frequently affected road locations.
- **Predictive Maintenance:** Analyse historical road damage patterns to support maintenance planning.
- **Multilingual AI Assistant:** Improve accessibility for users across different regions.
- **Pedestrian Intent Analysis:** Explore additional road safety insights.
- **Advanced Analytics:** Generate road condition reports and identify recurring damage patterns.
- **Mobile Application:** Extend monitoring and reporting capabilities to smartphones.

---

## 🤝 Contributing

Contributions, suggestions, and improvements are welcome.

If you would like to contribute:

1. Fork the repository.
2. Create a new feature branch.
3. Commit your changes.
4. Push your branch.
5. Open a Pull Request.

---

## 🎯 Project Vision

Our vision is to build a smarter and safer road ecosystem through accessible IoT technology and intelligent road condition monitoring.

Road Sense aims to transform everyday vehicle movement into meaningful road safety information, helping identify damaged roads and supporting better infrastructure maintenance.

**Every road tells a story. Road Sense helps detect it.**

---

**Developed as an IoT-based Smart Road Safety Project.**

🚗 **ROAD SENSE | Detect. Report. Improve.**
