import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import './index.css';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import RegisterLandlord from './pages/RegisterLandlord';
import RegisterTenant from './pages/RegisterTenant';
import About from './pages/About';
import Pricing from './pages/Pricing';
import TenantDashboard from './pages/TenantDashboard';
import TenantPayRent from './pages/TenantPayRent';
import TenantPaymentHistory from './pages/TenantPaymentHistory';
import LandlordDashboard from './pages/LandlordDashboard';
import LandlordProperties from './pages/LandlordProperties';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register/landlord" element={<RegisterLandlord />} />
          <Route path="/register/tenant" element={<RegisterTenant />} />
          <Route path="/about" element={<About />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/tenant" element={<TenantDashboard />} />
          <Route path="/tenant/pay" element={<TenantPayRent />} />
          <Route path="/tenant/history" element={<TenantPaymentHistory />} />
          <Route path="/landlord" element={<LandlordDashboard />} />
          <Route path="/landlord/properties" element={<LandlordProperties />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
