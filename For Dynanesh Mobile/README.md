# SPIRO AI Mobile - Complete Documentation

A modern React Native (Expo) + TypeScript application for strategic intelligence and risk analysis in the automotive industry. This is a direct mobile port of the SPIRO AI Frontend web application.

## 📋 Table of Contents
- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Running the Application](#running-the-application)

## 🎯 Overview

**SPIRO AI Mobile** is an intelligent mobile platform designed for automotive companies to analyze Risk Intelligence, Strategic Intelligence, and Competitive Intelligence on the go. It mirrors the exact functionality of the SPIRO AI web platform.

## 🛠 Tech Stack

| Category | Technologies |
|----------|--------------|
| **Core Framework** | React Native (Expo) |
| **Language** | TypeScript |
| **State Management** | Redux Toolkit, Redux Persist |
| **Routing** | React Navigation |
| **Styling** | NativeWind (Tailwind CSS for React Native) |
| **Icons** | Lucide React Native |
| **AI Integration** | Gemini API |

## 📁 Project Structure
The structure exactly mirrors the web application for maximum code reuse.
```
For Dynanesh Mobile/
├── src/
│   ├── components/             # Reusable UI components (NativeWind)
│   ├── pages/                  # Mobile screens mapping to web pages
│   ├── data/                   # Mock/static data
│   ├── store/                  # Redux store configuration
│   ├── types/                  # TypeScript interfaces & types
│   ├── services/               # API & external services
│   └── utils/                  # Utility functions
├── App.tsx                     # Main entry point with React Navigation
├── tailwind.config.js          # NativeWind setup
├── babel.config.js             # Babel plugins
└── README.md                   # This file
```

## 🎮 Running the Application

### Development Server

```bash
# Start the Expo development server
npx expo start
```

Press `a` to open Android emulator, or `i` to open iOS simulator. You can also scan the QR code with the Expo Go app on your physical device.
