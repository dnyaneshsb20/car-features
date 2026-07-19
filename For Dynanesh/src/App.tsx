import { useEffect, useState, lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import store, { persistor } from './store/store';
import type { RootState } from './store/store';
import './App.css';
import { setUser } from './store/userSlice';
import { canAccessCITab, canAccessSection } from './config/permissions';
import type { CITab, MainSection } from './config/permissions';

// ── These are tiny/critical — keep as direct imports ─────────────────────────
import AuthGuard from "./components/AuthGuard";
import Unauthorized from "./components/Unauthorized";
import Layout from "./components/Layout";
import NotFound from "./components/NotFound";
import CustomerIntelligence from "./pages/Competitive-Intelligence/CustomerIntelligence/CustomerIntelligence";

// ── Lazy load all page-level components ──────────────────────────────────────
const RiskIntelligence        = lazy(() => import("./pages/RiskIntelligence"));
const StrategicIntelligence   = lazy(() => import("./pages/StrategicIntelligence"));
const AutoIntelligence        = lazy(() => import("./pages/Strategic Intelligence/Auto Intelligence/AutoIntelligence"));
const AuditIntelligence       = lazy(() => import("./pages/AuditIntelligence"));
const SupplyChainIntelligence = lazy(() => import("./pages/SupplyChainIntelligence"));
const CompetitiveIntelligence = lazy(() => import("./pages/CompetitiveIntelligence"));

// ── CI sub-routes — lazy loaded individually so each tab is its own chunk ────
const CommandCenter      = lazy(() => import("./pages/Competitive-Intelligence/CommandCenter/CommandCenter"));
const MarketingIntelligence  = lazy(() => import("./pages/Competitive-Intelligence/MarketingIntelligence/MarketingIntelligence"));
const PriceIntelligence  = lazy(() => import("./pages/Competitive-Intelligence/PriceIntelligence/PriceIntelligence"));
const SWOTAndTOWS        = lazy(() => import("./pages/Competitive-Intelligence/SWOT-TOWS/SWOTAndTOWS"));
const ScenarioSimulator  = lazy(() => import("./pages/Competitive-Intelligence/ScenarioSimulator/ScenarioSimulator"));
const Governance         = lazy(() => import("./pages/Competitive-Intelligence/Governance/Governance"));
const BrandIntelligence  = lazy(() => import("./pages/Competitive-Intelligence/BrandIntelligence/BrandIntelligence"));

// ── Reusable page-level spinner ───────────────────────────────────────────────
const PageLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="text-center space-y-3">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500 mx-auto" />
      <p className="text-sm text-muted-foreground">Loading...</p>
    </div>
  </div>
);

// ─── Section Guard ────────────────────────────────────────────────────────────
// Protects main sections (competitive intelligence, risk intelligence, strategic intelligence, supplychain intelligence)
function SectionGuard({ section, children }: { section: MainSection; children: React.ReactNode }) {
  const selectedRole = useSelector((state: RootState) => state.user.selectedRole);

  // Safety net: if somehow no role (future-proofing)
  if (!selectedRole) return <>{children}</>;

  if (!canAccessSection(selectedRole, section)) {
    return (
      <Unauthorized
        message={`You don't have access to this section.`}
      />
    );
  }

  return <>{children}</>;
}

// ─── CI Tab Guard ─────────────────────────────────────────────────────────────
// Protects individual Competitive Intelligence tabs.
// If restricted → show Unauthorized message (NOT redirect).
// Redirect would silently swallow the attempt; Unauthorized makes it clear.
function CITabGuard({ tab, children }: { tab: CITab; children: React.ReactNode }) {
  const selectedRole = useSelector((state: RootState) => state.user.selectedRole);

  // No role selected (shouldn't happen with default, but safety net)
  if (!selectedRole) return <>{children}</>;

  if (!canAccessCITab(selectedRole, tab)) {
    return (
      <Unauthorized
        message={`You don't have access to this section.`}
      />
    );
  }

  return <>{children}</>;
}

// ─── AppWrapper ───────────────────────────────────────────────────────────────
function AppWrapper() {
  const [isInitialized, setIsInitialized] = useState(false);
  const dispatch = useDispatch();

  // Initialize user data from sessionStorage BEFORE rendering any routes
  useEffect(() => {
    // const sessionUser = JSON.parse(sessionStorage.getItem("tml_user_data") || "{}");
     const sessionUser = {
      userPrincipalName: "k0000001.sat@tatamotors.com",
      photoUrl: "",
      firstname: "Karankumar",
      surname: "Khandelwal"
    }

    if (sessionUser && Object.keys(sessionUser).length > 0) {
      dispatch(setUser({
          photoUrl: sessionUser.photoUrl,
          userPrincipalName: sessionUser.userPrincipalName,
          givenName: sessionUser.firstname,
          surname: sessionUser.surname
      }));
    }
    
    // Mark as initialized regardless of whether user data exists
    setIsInitialized(true);
  }, [dispatch]);

  // Show loading while initializing
  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Initializing...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      {/* ── Single Suspense boundary wrapping all lazy routes ── */}
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Redirect root to competitiveintelligence (CHANGED) */}
          <Route path="/spiroai-pv" element={<Navigate to="/spiroai-pv/competitiveintelligence" replace />} />
          
          {/* Main Layout with Header + Subheader */}
          <Route path="/spiroai-pv" element={<AuthGuard><Layout /></AuthGuard>}>
            {/* Competitive Intelligence Routes (MOVED TO FIRST) */}
            <Route path="competitiveintelligence" element={
                <SectionGuard section="competitiveintelligence">
                  <CompetitiveIntelligence />
                </SectionGuard>
              }>
              {/* Redirect to marketing-intelligence by default */}
              <Route index element={<Navigate to="marketing-intelligence" replace />} />
              <Route path="command-center"
                element={<CITabGuard tab="command-center"><CommandCenter /></CITabGuard>} />
              <Route path="marketing-intelligence"
                element={<CITabGuard tab="marketing-intelligence"><MarketingIntelligence /></CITabGuard>} />
              <Route path="price-intelligence"
                element={<CITabGuard tab="price-intelligence"><PriceIntelligence /></CITabGuard>} />
              <Route path="market-map"
                element={<CITabGuard tab="market-map"><div className="p-6"><h1 className="text-2xl font-bold">Market Map</h1></div></CITabGuard>} />
              <Route path="swot"
                element={<CITabGuard tab="swot"><SWOTAndTOWS /></CITabGuard>} />
              <Route path="scenario-simulator"
                element={<CITabGuard tab="scenario-simulator"><ScenarioSimulator /></CITabGuard>} />
              <Route path="brand-intelligence"
                element={<CITabGuard tab="brand-intelligence"><BrandIntelligence /></CITabGuard>} />
              <Route path="finance"
                element={<CITabGuard tab="finance"><div className="p-6"><h1 className="text-2xl font-bold">Finance</h1></div></CITabGuard>} />
              <Route path="governance"
                element={<CITabGuard tab="governance"><Governance /></CITabGuard>} />
               <Route path ="customer-intelligence" 
                element={<CITabGuard tab="customer-intelligence"><CustomerIntelligence /></CITabGuard>} />
            </Route>    

            {/* Risk Intelligence Route (RENAMED from News Insights) */}
            <Route path="riskintelligence" element={
                <SectionGuard section="riskintelligence">
                  <RiskIntelligence />
                </SectionGuard>
              } />
            
            {/* Strategic Intelligence Route (RENAMED from Research Desk) */}
            <Route path="strategicintelligence" element={
                <SectionGuard section="strategicintelligence">
                  <StrategicIntelligence />
                </SectionGuard>
              }>
              <Route index element={<Navigate to="auto-intelligence" replace />} />
              <Route path="auto-intelligence" element={<AutoIntelligence />} />
            </Route>

            {/* Supply Chain Intelligence Route (NEW) */}
            <Route path="supplychainintelligence" element={
                <SectionGuard section="supplychainintelligence">
                  <SupplyChainIntelligence />
                </SectionGuard>
              } />
              
            {/* Audit Intelligence Route (NEW) */}
            <Route path="auditintelligence" element={
                <SectionGuard section="auditintelligence">
                  <AuditIntelligence />
                </SectionGuard>
              } />  
          </Route>
          
          {/* 404 Route */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

// ─── Root App ─────────────────────────────────────────────────────────────────
function App() {
  return (
    <Provider store={store}>
      <PersistGate loading={<div>Loading...</div>} persistor={persistor}>
        <AppWrapper />
      </PersistGate>
    </Provider>
  );
}

export default App;
