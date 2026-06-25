# SPIRO AI Frontend - Complete Documentation

A modern React + TypeScript + Vite application for strategic intelligence and risk analysis in the automotive industry.

## 📋 Table of Contents
- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation & Setup](#installation--setup)
- [Running the Application](#running-the-application)
- [Building for Production](#building-for-production)
- [Key Features](#key-features)
- [File Structure Explanation](#file-structure-explanation)
- [Component Architecture](#component-architecture)
- [State Management](#state-management)
- [API Integration](#api-integration)
- [Environment Variables](#environment-variables)
- [Development Tips](#development-tips)
- [Troubleshooting](#troubleshooting)

## 🎯 Overview

**SPIRO AI** is an intelligent platform designed for automotive companies to analyze:
- **Risk Intelligence**: Monitor and analyze risks across supply chains, markets, and operations
- **Strategic Intelligence**: Track market trends, competitor moves, and strategic opportunities
- **Competitive Intelligence**: Analyze competitor offerings, pricing, governance, and SWOT analysis

The application provides real-time dashboards, scenario simulation, and actionable insights through interactive visualizations.

## 🛠 Tech Stack

| Category | Technologies |
|----------|--------------|
| **Frontend Framework** | React 19.2.0 |
| **Language** | TypeScript 5.9+ |
| **Build Tool** | Vite 7.2.4 |
| **State Management** | Redux Toolkit 2.6.1, Redux Persist 6.0.0 |
| **Routing** | React Router DOM 7.9.6 |
| **UI Components** | Radix UI (Dialog, Avatar, Dropdown, Tabs, Tooltip, Scroll Area) |
| **Styling** | Tailwind CSS 3.4.18, PostCSS 8.5.6 |
| **Animations** | Tailwind Animate 1.0.7 |
| **Icons** | Lucide React 0.554.0 |
| **Charts & Visualization** | Recharts 3.5.0, Leaflet 1.9.4, React Leaflet 5.0.0 |
| **Date Handling** | React DatePicker 9.1.0 |
| **Virtualization** | React Window 1.8.11 |
| **AI Integration** | Gemini API (Google Generative AI) |
| **HTTP Client** | Fetch API |
| **Linting** | ESLint 9.39.1 |
| **Dev Tools** | Vite Plugin Static Copy 3.1.4 |

## 📁 Project Structure

```
SPIRO_Frontend/
├── public/
│   └── web.config              # IIS configuration for routing
├── src/
│   ├── assets/                 # Images (logos, icons, brand assets)
│   │   ├── *.jpg, *.png, *.webp
│   │   └── titleLogo.png
│   │
│   ├── components/             # Reusable UI components
│   │   ├── AuthGuard.tsx       # Route protection & auth logic
│   │   ├── Layout.tsx          # Main layout wrapper
│   │   ├── Header.tsx          # Top navigation
│   │   ├── Subheader.tsx       # Filters & tabs
│   │   ├── Footer.tsx          # Footer section
│   │   ├── ChatbotModal.tsx    # AI chatbot interface
│   │   ├── FloatingChatButton.tsx
│   │   │
│   │   # Radix UI Component Wrappers
│   │   ├── dialog.tsx
│   │   ├── button.tsx
│   │   ├── input.tsx
│   │   ├── badge.tsx
│   │   ├── card.tsx
│   │   ├── avatar.tsx
│   │   ├── scroll-area.tsx
│   │   ├── tabs.tsx
│   │   ├── dropdown-menu.tsx
│   │   └── tooltip.tsx
│   │
│   ├── pages/                  # Page-level components
│   │   ├── RiskIntelligence.tsx
│   │   ├── StrategicIntelligence.tsx
│   │   ├── CompetitiveIntelligence.tsx
│   │   ├── SupplyChainIntelligence.tsx
│   │   ├── AuditIntelligence.tsx
│   │   │
│   │   ├── Risk-Intelligence/
│   │   │   ├── MetricsCards.tsx      # KPI cards with animations
│   │   │   ├── EventsPanel.tsx       # Risk events listing
│   │   │   └── FeedbackDialog.tsx
│   │   │
│   │   └── Competitive-Intelligence/
│   │       ├── CommandCenter/
│   │       ├── SWOT-TOWS/
│   │       ├── Governance/
│   │       ├── MarketingIntelligence/
│   │       ├── PriceIntelligence/
│   │       └── ScenarioSimulator/     # AI-powered scenario analysis
│   │
│   ├── data/                   # Mock/static data
│   │   ├── heat-map-data.ts    # Risk event data
│   │   ├── command-center-data.ts
│   │   ├── governance-data.ts
│   │   ├── swot-tows-data.ts
│   │   ├── marketingintelligence-data.ts
│   │   └── priceintelligence-data.ts
│   │
│   ├── store/                  # Redux store configuration
│   │   ├── store.ts            # Redux + Redux Persist setup
│   │   └── userSlice.ts        # User state management
│   │
│   ├── types/                  # TypeScript interfaces & types
│   │   ├── types.ts            # Core types (RiskEvent, OpportunityEvent)
│   │   ├── governance.ts
│   │   ├── marketingintelligence.ts
│   │   ├── priceintelligence.ts
│   │   ├── scenariosimulator.ts
│   │   └── swot_tows.ts
│   │
│   ├── services/               # API & external services
│   │   └── api.ts              # API calls & data fetching
│   │
│   ├── utils/                  # Utility functions
│   │   ├── utils.ts            # Date formatting, helpers
│   │   └── eventHelpers.ts     # Risk event processing
│   │
│   ├── App.tsx                 # Main app with routing
│   ├── main.tsx                # React DOM entry point
│   ├── index.css               # Global styles
│   └── App.css                 # App-specific styles
│
├── .env                        # Environment variables (local)
├── .env.example                # Template for env variables
├── .gitignore                  # Git ignore rules
├── package.json                # Dependencies & scripts
├── tsconfig.json               # TypeScript config
├── tsconfig.app.json           # App-specific TS config
├── tsconfig.node.json          # Build tool TS config
├── vite.config.ts              # Vite build configuration
├── tailwind.config.js          # Tailwind CSS setup
├── postcss.config.js           # PostCSS plugins
├── eslint.config.js            # ESLint rules
├── index.html                  # HTML entry point
├── components.json             # Radix UI components config
└── README.md                   # This file
```

## 📦 Prerequisites

Before you begin, ensure you have:

- **Node.js**: v18.0.0 or higher ([Download](https://nodejs.org/))
- **npm**: v9.0.0 or higher (comes with Node.js)
- **Git**: For version control
- **Code Editor**: VS Code recommended ([Download](https://code.visualstudio.com/))
- **Browser**: Modern browser (Chrome, Firefox, Safari, Edge)

**Verify installations:**
```bash
node --version    # Should show v18.0.0+
npm --version     # Should show v9.0.0+
git --version     # Should show git version 2.x+
```

## 🚀 Installation & Setup

### Step 1: Clone the Repository
```bash
git clone <repository-url>
cd SPIRO_Frontend
```

### Step 2: Install Dependencies
```bash
npm install
```

This command reads `package.json` and installs all required packages in the `node_modules/` folder.

**What gets installed:**
- React and related libraries
- Redux for state management
- Tailwind CSS and UI components
- Development tools (ESLint, TypeScript)
- Build tools (Vite)

### Step 3: Configure Environment Variables

Create a `.env` file in the project root:

```bash
cp .env.example .env  # If template exists
# OR manually create .env
```

Add required variables:
```env
# API Configuration
VITE_API_BASE_URL=https://your-api-endpoint.com
VITE_API_KEY=your_api_key_here

# Gemini AI (for Scenario Simulator)
VITE_GEMINI_API_KEY=your_gemini_api_key

# Application Settings
VITE_APP_NAME=SPIRO AI
VITE_APP_VERSION=1.0.0

# Feature Flags
VITE_ENABLE_ANALYTICS=true
VITE_DEBUG_MODE=false
```

**⚠️ Important**: Never commit `.env` file to git. It's in `.gitignore` for security.

### Step 4: Verify Installation

```bash
npm run lint     # Check code quality
```

## 🎮 Running the Application

### Development Server

```bash
npm run dev
```

**What happens:**
- Vite starts a local dev server (typically http://localhost:5173)
- Browser opens automatically
- Hot Module Replacement (HMR) enabled - changes reflect instantly
- Console shows any build errors

**Access the app:**
- Open browser to `http://localhost:5173`
- Navigate using the sidebar menu
- Check browser console (F12) for any errors

### Development Workflow

1. **Make code changes** → File auto-saves
2. **See live updates** → Browser refreshes automatically
3. **Check console** → Press F12 to view logs/errors
4. **Stop server** → Press `Ctrl+C` in terminal

## 🏗 Building for Production

### Create Optimized Build

```bash
npm run build
```

**What it does:**
- Compiles TypeScript to JavaScript
- Bundles and minifies code
- Optimizes images and assets
- Creates `dist/` folder with production files
- Generates source maps for debugging

**Output:**
```
dist/
├── index.html          # Main HTML file
├── spiroai-pv/         # Application files (based on vite.config base: '/spiroai-pv/')
│   ├── assets/
│   ├── *.js
│   └── *.css
└── web.config         # IIS configuration
```

### Preview Production Build

```bash
npm run preview
```

Opens a local server showing the production build (http://localhost:4173).

### Deploy to Azure / IIS

The `web.config` file is pre-configured for IIS deployment:

```bash
npm run build
# Copy contents of 'dist/' to your web server
# The web.config handles React Router routing
```

## ✨ Key Features

### 1. **Risk Intelligence Dashboard**
- Real-time KPI metrics with animations
- Risk severity breakdown (Critical, High, Medium, Low)
- Opportunity tracking (Outstanding, Excellent, Good, Fair)
- Interactive heatmap showing risk distribution
- Event panel with filtering and search

### 2. **Competitive Intelligence**
- **Command Center**: Market overview and competitor tracking
- **SWOT/TOWS Analysis**: Strategic positioning
- **Governance**: Company governance analysis
- **Marketing Intelligence**: Product comparison
- **Price Intelligence**: Pricing analysis
- **Scenario Simulator**: AI-powered what-if analysis using Gemini API

### 3. **Strategic Intelligence**
- Market trends and signals
- Supply chain monitoring
- Actionable recommendations

### 4. **AI-Powered Chatbot**
- Context-aware Q&A
- News analysis and insights
- Integration with risk/opportunity events

## 📚 File Structure Explanation

### Core Application Files

**`src/App.tsx`**
- Main app component
- Defines all routes
- Wraps app with Redux Provider and PersistGate

**`src/main.tsx`**
- React DOM render entry point
- Bootstraps the application

**`src/components/Layout.tsx`**
- Wraps all pages
- Contains Header, Subheader, Footer
- Manages sidebar navigation

### Pages Structure

Each main page follows this pattern:

```typescript
// pages/RiskIntelligence.tsx
const RiskIntelligence = () => {
  const [filters, setFilters] = useState(...);
  const [data, setData] = useState(...);
  
  useEffect(() => {
    // Fetch data from API
  }, [filters]);
  
  return (
    <div>
      {/* Sub-components like MetricsCards, EventsPanel */}
    </div>
  );
};
```

### Component Organization

- **Smart Components** (pages/): Handle state & logic
- **Dumb Components** (components/): Pure UI, receive props
- **Radix UI Wrappers**: Styled wrapper components around Radix primitives

## 🔄 State Management

### Redux Store Structure

```typescript
store/
├── store.ts          // Store configuration + Redux Persist
└── userSlice.ts      // User auth state

// Usage in components:
import { useSelector, useDispatch } from 'react-redux';
import { setUser } from './store/userSlice';

const MyComponent = () => {
  const user = useSelector((state: RootState) => state.user);
  const dispatch = useDispatch();
  
  const handleLogin = (userData) => {
    dispatch(setUser(userData));
  };
};
```

### Persistence

Redux Persist automatically saves state to localStorage:
```typescript
// User state persists across browser sessions
// Configured in store.ts with Redux Persist
```

## 🌐 API Integration

### Making API Calls

**`src/services/api.ts`** contains all API functions:

```typescript
// Example API call
export const fetchRiskEvents = async (filters: FilterType) => {
  const response = await fetch(`${API_BASE_URL}/risks`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });
  return response.json();
};
```

**Usage in components:**
```typescript
import { apiService } from '../services/api';

const MyComponent = () => {
  useEffect(() => {
    apiService.fetchRiskEvents(filters).then(data => {
      setData(data);
    });
  }, [filters]);
};
```

### Gemini AI Integration

**Scenario Simulator** uses Gemini API:

```typescript
// pages/Competitive-Intelligence/ScenarioSimulator/ScenarioSimulator.tsx

const callGemini = async (prompt: string) => {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': GEMINI_API_KEY
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          response_mime_type: 'application/json',
          temperature: 0.2
        }
      })
    }
  );
  return response.json();
};
```

## ⚙️ Environment Variables

Create `.env` file with these variables:

```env
# ============ API Configuration ============
VITE_API_BASE_URL=https://api.example.com
VITE_API_KEY=your_api_key_here
VITE_API_TIMEOUT=30000

# ============ Gemini AI Setup ============
VITE_GEMINI_API_KEY=your_gemini_key_here
VITE_GEMINI_MODEL=gemini-2.5-flash

# ============ Application Settings ============
VITE_APP_NAME=SPIRO AI
VITE_APP_VERSION=1.0.0
VITE_BASE_PATH=/spiroai-pv/

# ============ Feature Flags ============
VITE_ENABLE_CHATBOT=true
VITE_ENABLE_SCENARIO_SIMULATOR=true
VITE_ENABLE_ANALYTICS=true
VITE_DEBUG_MODE=false

# ============ OAuth/Auth (if needed) ============
VITE_AUTH_PROVIDER=azure
VITE_CLIENT_ID=your_client_id
VITE_TENANT_ID=your_tenant_id
```

**Access in code:**
```typescript
const API_KEY = import.meta.env.VITE_API_KEY;
const isDev = import.meta.env.DEV;
```

## 💡 Development Tips

### 1. Component Creation

Create a new component:

```typescript
// src/components/MyComponent.tsx
import React from 'react';
import { cn } from '../utils/utils';

interface MyComponentProps {
  title: string;
  onClick?: () => void;
}

const MyComponent: React.FC<MyComponentProps> = ({ title, onClick }) => {
  return (
    <div className="p-4 bg-white rounded-lg shadow">
      <h2 className="text-xl font-bold">{title}</h2>
      {onClick && <button onClick={onClick}>Click me</button>}
    </div>
  );
};

export default MyComponent;
```

### 2. Creating a New Page

```typescript
// src/pages/MyPage.tsx
import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/card';

const MyPage = () => {
  const [data, setData] = useState(null);
  
  useEffect(() => {
    // Fetch data on mount
  }, []);
  
  return (
    <Layout>
      <div className="container mx-auto p-4">
        <h1 className="text-3xl font-bold mb-6">My Page</h1>
        <Card>
          <CardHeader>
            <CardTitle>Content</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Your content */}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default MyPage;
```

### 3. Adding Routes

```typescript
// src/App.tsx
import MyPage from './pages/MyPage';

function App() {
  return (
    <Routes>
      <Route path="/my-page" element={<MyPage />} />
    </Routes>
  );
}
```

### 4. Using Tailwind CSS

```tsx
// Classes are already in tailwind.config.js
<div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border border-blue-200">
  <h2 className="text-lg font-semibold text-gray-900">Title</h2>
  <button className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
    Action
  </button>
</div>
```

### 5. Type Safety

Always define types for your components and data:

```typescript
// src/types/myfeature.ts
export interface MyFeatureData {
  id: string;
  name: string;
  status: 'active' | 'inactive';
  createdAt: Date;
}

// Usage
import type { MyFeatureData } from '../types/myfeature';

const MyComponent: React.FC<{ data: MyFeatureData }> = ({ data }) => {
  return <div>{data.name}</div>;
};
```

### 6. Debugging

**Browser DevTools:**
```bash
# Open DevTools
F12 or Right-click > Inspect

# Redux State
Install Redux DevTools extension in Chrome/Firefox
View all state changes in real-time

# React Components
Install React Developer Tools extension
View component props and state
```

**Console Logging:**
```typescript
console.log('Regular log', variable);
console.error('Error:', error);
console.warn('Warning:', warning);
console.table(arrayOfObjects); // Display as table
```

## 🔧 Troubleshooting

### Issue: Port 5173 Already in Use

**Solution:**
```bash
# Kill process using port 5173
# Windows:
netstat -ano | findstr :5173
taskkill /PID <PID> /F

# Mac/Linux:
lsof -i :5173
kill -9 <PID>

# Or use different port:
npm run dev -- --port 3000
```

### Issue: Dependencies Not Installing

```bash
# Clear npm cache
npm cache clean --force

# Delete node_modules and lock file
rm -rf node_modules package-lock.json

# Reinstall
npm install
```

### Issue: TypeScript Errors

```bash
# Check TypeScript compilation
npx tsc --noEmit

# Fix common issues
npm run lint -- --fix
```

### Issue: Build Fails

```bash
# Check for errors
npm run build

# Clear Vite cache
rm -rf node_modules/.vite

# Rebuild
npm install && npm run build
```

### Issue: API Calls Failing

- ✅ Check `.env` file has correct API keys
- ✅ Verify API endpoint is reachable
- ✅ Check browser network tab (F12 > Network)
- ✅ Check CORS headers if cross-origin
- ✅ Verify authentication tokens are valid

### Issue: Styling Not Applied

```bash
# Rebuild Tailwind CSS
npm run build

# Check tailwind.config.js has correct content paths
# content: [
#   "./index.html",
#   "./src/**/*.{js,ts,jsx,tsx}",
# ]
```

## 📖 Useful Commands Reference

```bash
npm run dev              # Start development server
npm run build            # Create production build
npm run preview          # Preview production build
npm run lint             # Check code quality
npm run lint -- --fix    # Auto-fix lint issues
npm install              # Install dependencies
npm update               # Update packages
npm audit                # Check for vulnerabilities
```

## 🤝 Contributing Guidelines

1. Create a new branch: `git checkout -b feature/my-feature`
2. Make changes and test locally
3. Run linter: `npm run lint -- --fix`
4. Commit: `git commit -m "feat: add my feature"`
5. Push: `git push origin feature/my-feature`
6. Create Pull Request

## 📚 Learning Resources

- [React Documentation](https://react.dev)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Vite Guide](https://vite.dev)
- [Tailwind CSS](https://tailwindcss.com)
- [Redux Toolkit](https://redux-toolkit.js.org)
- [React Router](https://reactrouter.com)
- [Radix UI](https://www.radix-ui.com)

## 📞 Support

For issues or questions:
1. Check this README
2. Review code comments
3. Check browser console for errors
4. Ask team lead or senior developer

---

**Last Updated**: 2025
**Version**: 1.0.0
