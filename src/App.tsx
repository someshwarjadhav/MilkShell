import type * as React from 'react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { useLoginData } from './hooks/useSessionData';
import { isRouteAllowed, useNav } from './layout/nav';
import { applySession, ensureMenu, isSessionDataLoaded, loadSessionData } from './services/bootstrap';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { PageLoader } from './components/ui/PageLoader';
import { landingRouteFor } from './config/landingRoutes';

const Login = lazy(() => import('./pages/Login'));
const AppShell = lazy(() => import('./layout/AppLayout'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Settings = lazy(() => import('./pages/Settings'));
const FarmerCollection = lazy(() => import('./pages/reports/FarmerCollection'));
const FarmerCollectionReport = lazy(() => import('./pages/reports/FarmerCollectionReport'));
const FarmerwiseCollection = lazy(() => import('./pages/reports/FarmerwiseCollection'));
const UnionwiseCollection = lazy(() => import('./pages/reports/UnionwiseCollection'));
const VlccCollectionReport = lazy(() => import('./pages/reports/VlccCollectionReport'));
const VlcStatus = lazy(() => import('./pages/reports/VlcStatus'));
const VarianceReport = lazy(() => import('./pages/reports/VarianceReport'));
const CdaReport = lazy(() => import('./pages/reports/CdaReport'));
const FarmerMaster = lazy(() => import('./pages/master/FarmerMaster'));
const Contact = lazy(() => import('./pages/Contact'));
const StoragePlan = lazy(() => import('./pages/StoragePlan'));
const NotFound = lazy(() => import('./pages/NotFound'));
const LiveCollection = lazy(() => import('./pages/LiveCollection'));
const Farmers = lazy(() => import('./pages/Farmers'));
const Centers = lazy(() => import('./pages/Centers'));
const RateChart = lazy(() => import('./pages/RateChart'));
const Billing = lazy(() => import('./pages/Billing'));
const FarmerBill = lazy(() => import('./pages/billing/FarmerBill'));
const CashPaymentSummary = lazy(() => import('./pages/billing/CashPaymentSummary'));
const BankPaymentSummary = lazy(() => import('./pages/billing/BankPaymentSummary'));
const StandardDeduction = lazy(() => import('./pages/billing/StandardDeduction'));
const VlcStandardDeduction = lazy(() => import('./pages/billing/VlcStandardDeduction'));
const CattleFeedFarmerBill = lazy(() => import('./pages/billing/CattleFeedFarmerBill'));
const VlcMilkBill = lazy(() => import('./pages/billing/VlcMilkBill'));
const BillUnfreeze = lazy(() => import('./pages/administrator/BillUnfreeze'));
const DpuSyncAsync = lazy(() => import('./pages/administrator/DpuSyncAsync'));
const ReceiptVoucher = lazy(() => import('./pages/account/ReceiptVoucher'));
const PaymentVoucher = lazy(() => import('./pages/account/PaymentVoucher'));
const VlcMaster = lazy(() => import('./pages/master/VlcMaster'));
const RateMaster = lazy(() => import('./pages/master/RateMaster'));
const RateStatus = lazy(() => import('./pages/master/RateStatus'));
const DeductionMaster = lazy(() => import('./pages/master/DeductionMaster'));
const DeductionPriority = lazy(() => import('./pages/billing/DeductionPriority'));
const VlcMilkEntry = lazy(() => import('./pages/transactions/VlcMilkEntry'));
const FarmerMilkEntry = lazy(() => import('./pages/transactions/FarmerMilkEntry'));
const ManageCollection = lazy(() => import('./pages/transactions/ManageCollection'));
const SaleEntry = lazy(() => import('./pages/transactions/SaleEntry'));
const DeductionEntry = lazy(() => import('./pages/transactions/DeductionEntry'));
const CleaningReport = lazy(() => import('./pages/reports/CleaningReport'));
const EkoCalibration = lazy(() => import('./pages/reports/EkoCalibration'));
const EkoCorrection = lazy(() => import('./pages/reports/EkoCorrection'));
const Quality = lazy(() => import('./pages/Quality'));
const Pipeline = lazy(() => import('./pages/Pipeline'));
const MobileAppSettings = lazy(() => import('./pages/settings/MobileAppSettings'));
const DpuSettings = lazy(() => import('./pages/settings/DpuSettings'));
const EkoMilkSettings = lazy(() => import('./pages/settings/EkoMilkSettings'));
const UserAccess = lazy(() => import('./pages/administrator/UserAccess'));
const EncryptionDecryption = lazy(() => import('./pages/administrator/EncryptionDecryption'));
const PortalForm = lazy(() => import('./pages/FormPlaceholder'));


const PAGES: Record<string, React.LazyExoticComponent<React.ComponentType>> = {
  '/': Dashboard,
  '/settings': Settings,
  '/portal/profile': Settings,
  '/contact': Contact,
  '/storage-plan': StoragePlan,
  '/live': LiveCollection,
  '/collections': FarmerCollection,
  '/reports/farmer-collection-report': FarmerCollectionReport,
  '/reports/farmerwise': FarmerwiseCollection,
  '/reports/vlcc': VlccCollectionReport,
  '/reports/unionwise': UnionwiseCollection,
  '/reports/vlc-status': VlcStatus,
  '/reports/variance': VarianceReport,
  '/reports/cda': CdaReport,
  '/reports/cleaning': CleaningReport,
  '/reports/eko-calibration': EkoCalibration,
  '/reports/eko-correction': EkoCorrection,
  '/transactions/vlc-milk-entry': VlcMilkEntry,
  '/transactions/farmer-milk-entry': FarmerMilkEntry,
  '/transactions/manage-collection': ManageCollection,
  '/transactions/sale-entry': SaleEntry,
  '/transactions/deduction-entry': DeductionEntry,
  '/farmers': Farmers,
  '/farmers/report': Farmers,
  '/centers': Centers,
  '/rates': RateChart,
  '/master/vlc-master': VlcMaster,
  '/master/farmer-master': FarmerMaster,
  '/master/excel-rate-upload': RateMaster,
  '/master/rate-status': RateStatus,
  '/master/deduction-master': DeductionMaster,
  '/billing': Billing,
  '/billing/farmer-bill': FarmerBill,
  '/billing/bank-payment-summary': BankPaymentSummary,
  '/billing/cash-payment-summary': CashPaymentSummary,
  '/billing/deduction-priority': DeductionPriority,
  '/billing/standard-deduction': StandardDeduction,
  '/billing/vlc-standard-deduction': VlcStandardDeduction,
  '/billing/cattlefeed-farmer-bill': CattleFeedFarmerBill,
  '/billing/vlc-milk-bill': VlcMilkBill,
  '/portal/account/receipt-voucher': ReceiptVoucher,
  '/portal/account/payment-voucher': PaymentVoucher,
  '/settings/dpu-settings': DpuSettings,
  '/settings/mobile-app': MobileAppSettings,
  '/settings/eko-milk-settings': EkoMilkSettings,
  '/administrator/user-access': UserAccess,
  '/administrator/bill-unfreeze': BillUnfreeze,
  '/administrator/bill-freeze': BillUnfreeze,
  '/administrator/dpu-sync-async': DpuSyncAsync, 
  '/portal/administrator/encryptiondecryption': EncryptionDecryption,
  '/quality': Quality,
  '/pipeline': Pipeline,
  '/portal/*': PortalForm,
};

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
};

const HomeRoute: React.FC = () => {
  const { user } = useAuth();
  const landing = landingRouteFor(user?.email);
  if (landing) return <Navigate to={landing} replace />;
  return <Dashboard />;
};

const SessionGate: React.FC = () => {
  const { logout } = useAuth();
  const profile = useLoginData();
  const [ready, setReady] = useState(isSessionDataLoaded());
  const started = useRef<Promise<void> | null>(null);

  useEffect(() => {
    if (!profile) {
      logout();
      return;
    }
    if (isSessionDataLoaded()) {
      setReady(true);
      if (profile.userId) void ensureMenu(profile.userId);
      return;
    }
    started.current ??= loadSessionData(profile).then(() => applySession(profile));
    let alive = true;
    void started.current.then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [profile, logout]);

  if (!profile) return <Navigate to="/login" replace />;
  return ready ? <Outlet /> : <PageLoader full />;
};


const RouteGate: React.FC = () => {
  const { pathname } = useLocation();
  const sections = useNav();
  return isRouteAllowed(sections, pathname) ? <Outlet /> : <NotFound />;
};

const Protected: React.FC = () => {
  const { user } = useAuth();
  return user ? <SessionGate /> : <Navigate to="/login" replace />;
};

const App: React.FC = () => {
  const { user } = useAuth();
  return (
    <ErrorBoundary>
      <ScrollToTop />
      <Suspense fallback={<PageLoader full />}>
        <Routes>
          <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
          <Route path="/register" element={user ? <Navigate to="/" replace /> : <Login />} />
          <Route element={<Protected />}>
            <Route element={<AppShell />}>
              <Route element={<RouteGate />}>
                {Object.entries(PAGES).map(([path, Page]) =>
                  path === '/' ? <Route key={path} index element={<HomeRoute />} /> : <Route key={path} path={path} element={<Page />} />,
                )}
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
};

export default App;