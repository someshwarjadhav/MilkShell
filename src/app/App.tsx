import type * as React from 'react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLoginData } from '../hooks/useSessionData';
import { isRouteAllowed, useNav } from '../components/layout/operations/nav';
import { applySession, ensureMenu, getCenters, isSessionDataLoaded, loadSessionData, refreshSessionCenters } from '../services/bootstrap';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { PageLoader } from '../components/ui/PageLoader';
import { landingRouteFor } from '../config/portal/landingRoutes';

const Login = lazy(() => import('../pages/auth/Login'));
const AppShell = lazy(() => import('../components/layout/AppShell'));
const Dashboard = lazy(() => import('../pages/dashboard/Dashboard'));
const Settings = lazy(() => import('../pages/settings/Settings'));
const FarmerCollection = lazy(() => import('../pages/collection/FarmerCollection'));
const FarmerCollectionReport = lazy(() => import('../pages/collection/FarmerCollectionReport'));
const FarmerwiseCollection = lazy(() => import('../pages/collection/FarmerwiseCollection'));
const UnionwiseCollection = lazy(() => import('../pages/collection/UnionwiseCollection'));
const VlccCollection = lazy(() => import('../pages/collection/VlccCollection'));
const VlccCollectionReport = lazy(() => import('../pages/collection/VlccCollectionReport'));
const VlcStatus = lazy(() => import('../pages/collection/VlcStatus'));
const VarianceReport = lazy(() => import('../pages/collection/VarianceReport'));
const MilkReconciliation = lazy(() => import('../pages/operations/reports/MilkReconciliation'));
const CdaReport = lazy(() => import('../pages/collection/CdaReport'));
const FarmerMaster = lazy(() => import('../pages/masters/FarmerMaster'));
const Contact = lazy(() => import('../pages/contact/Contact'));
const StoragePlan = lazy(() => import('../pages/storage/StoragePlan'));
const NotFound = lazy(() => import('../pages/system/NotFound'));
const LiveCollection = lazy(() => import('../pages/operations/LiveCollection'));
const Farmers = lazy(() => import('../pages/operations/Farmers'));
const Centers = lazy(() => import('../pages/operations/Centers'));
const RateChart = lazy(() => import('../pages/operations/RateChart'));
const Billing = lazy(() => import('../pages/operations/Billing'));
const FarmerBill = lazy(() => import('../pages/operations/billing/FarmerBill'));
const CashPaymentSummary = lazy(() => import('../pages/operations/billing/CashPaymentSummary'));
const BankPaymentSummary = lazy(() => import('../pages/operations/billing/BankPaymentSummary'));
const StandardDeduction = lazy(() => import('../pages/operations/billing/StandardDeduction'));
const VlcStandardDeduction = lazy(() => import('../pages/operations/billing/VlcStandardDeduction'));
const CattleFeedFarmerBill = lazy(() => import('../pages/operations/billing/CattleFeedFarmerBill'));
const VlcMilkBill = lazy(() => import('../pages/operations/billing/VlcMilkBill'));
const BillUnfreeze = lazy(() => import('../pages/operations/administrator/BillUnfreeze'));
const DpuSyncAsync = lazy(() => import('../pages/operations/administrator/DpuSyncAsync'));
const ReceiptVoucher = lazy(() => import('../pages/account/ReceiptVoucher'));
const PaymentVoucher = lazy(() => import('../pages/account/PaymentVoucher'));
const VlcMaster = lazy(() => import('../pages/operations/masters/VlcMaster'));
const RateMaster = lazy(() => import('../pages/operations/masters/RateMaster'));
const RateStatus = lazy(() => import('../pages/operations/masters/RateStatus'));
const DeductionMaster = lazy(() => import('../pages/operations/masters/DeductionMaster'));
const DeductionPriority = lazy(() => import('../pages/operations/billing/DeductionPriority'));
const VlcMilkEntry = lazy(() => import('../pages/operations/transactions/VlcMilkEntry'));
const FarmerMilkEntry = lazy(() => import('../pages/operations/transactions/FarmerMilkEntry'));
const ManageCollection = lazy(() => import('../pages/operations/transactions/ManageCollection'));
const SaleEntry = lazy(() => import('../pages/operations/transactions/SaleEntry'));
const DeductionEntry = lazy(() => import('../pages/operations/transactions/DeductionEntry'));
const CleaningReport = lazy(() => import('../pages/operations/reports/CleaningReport'));
const EkoCalibration = lazy(() => import('../pages/operations/reports/EkoCalibration'));
const EkoCorrection = lazy(() => import('../pages/operations/reports/EkoCorrection'));
const Quality = lazy(() => import('../pages/operations/Quality'));
const Pipeline = lazy(() => import('../pages/operations/Pipeline'));
const MobileAppSettings = lazy(() => import('../pages/operations/settings/MobileAppSettings'));
const DpuSettings = lazy(() => import('../pages/operations/settings/DpuSettings'));
const EkoMilkSettings = lazy(() => import('../pages/operations/settings/EkoMilkSettings'));
const UserAccess = lazy(() => import('../pages/operations/administrator/UserAccess'));
const EncryptionDecryption = lazy(() => import('../pages/operations/administrator/EncryptionDecryption'));
const PurchaseParty = lazy(() => import('../pages/operations/masters/PurchaseParty'));
const Dispatch = lazy(() => import('../pages/operations/transactions/Dispatch'));
const PortalForm = lazy(() => import('../pages/operations/FormPlaceholder'));



const PORTAL_PAGE_ALIASES: Record<string, string> = {
  milkpurchaseparty: '/master/purchase-party',
  purchaseparty: '/master/purchase-party',
  tankerdispatch: '/transactions/dispatch',
  dispatch: '/transactions/dispatch',
  dispatchdetails: '/transactions/dispatch',
};

const PortalRoute: React.FC = () => {
  const { pathname } = useLocation();
  const last = (pathname.split('/').filter(Boolean).pop() ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const target = PORTAL_PAGE_ALIASES[last];
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  const Page = target ? PAGES[target] : undefined;
  return Page ? <Page /> : <PortalForm />;
};

const PAGES: Record<string, React.ComponentType> = {
  '/': Dashboard,
  '/settings': Settings,
  '/portal/profile': Settings,
  '/contact': Contact,
  '/storage-plan': StoragePlan,
  '/live': LiveCollection,
  '/collections': FarmerCollection,
  '/reports/farmer-collection-report': FarmerCollectionReport,
  '/reports/farmerwise': FarmerwiseCollection,
  '/reports/vlcc-collection': VlccCollection,
  '/reports/vlcc': VlccCollectionReport,
  '/reports/unionwise': UnionwiseCollection,
  '/reports/vlc-status': VlcStatus,
  '/reports/variance': VarianceReport,
  '/reports/cda': CdaReport,
  '/reports/milk-reconciliation': MilkReconciliation,
  '/reports/cleaning': CleaningReport,
  '/reports/eko-calibration': EkoCalibration,
  '/reports/eko-correction': EkoCorrection,
  '/transactions/vlc-milk-entry': VlcMilkEntry,
  '/transactions/farmer-milk-entry': FarmerMilkEntry,
  '/transactions/manage-collection': ManageCollection,
  '/transactions/sale-entry': SaleEntry,
  '/transactions/dispatch': Dispatch,
  '/master/purchase-party': PurchaseParty,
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
  '/administrator/dpu-sync-async': DpuSyncAsync, 
  '/portal/administrator/encryptiondecryption': EncryptionDecryption,
  '/portal/tanker-dispatch/milkpurchaseparty': PurchaseParty,
  '/portal/tanker-dispatch/tankerdispatch': Dispatch,
  '/portal/tanker-dispatch/dispatch': Dispatch,
  '/quality': Quality,
  '/pipeline': Pipeline,
  '/portal/*': PortalRoute,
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

let centresRefreshed = false;

const SessionGate: React.FC = () => {
  const { logout } = useAuth();
  const profile = useLoginData();
  const [ready, setReady] = useState(isSessionDataLoaded());
  const started = useRef<Promise<void> | null>(null);
  
  const [centresVersion, setCentresVersion] = useState(0);

  useEffect(() => {
    if (!profile) {
      logout();
      return;
    }
    if (isSessionDataLoaded()) {
      setReady(true);
      if (profile.userId) void ensureMenu(profile.userId);
      
      if (!centresRefreshed) {
        centresRefreshed = true;
        const before = getCenters().map((c) => c.id).join(",");
        void refreshSessionCenters().then(() => {
          if (getCenters().map((c) => c.id).join(",") !== before)
            setCentresVersion((v) => v + 1);
        });
      }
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
  return ready ? <Outlet key={centresVersion} /> : <PageLoader full />;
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