import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Compass } from 'lucide-react';
import Shell from './components/Shell.jsx';
import { ButtonLink, EmptyState, LoadingBlock } from './components/ui.jsx';
const OverviewPage = lazy(() => import('./pages/OverviewPage.jsx'));
const CalculatorPage = lazy(() => import('./pages/CalculatorPage.jsx'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage.jsx'));
const RecordsPage = lazy(() => import('./pages/RecordsPage.jsx'));
const RecordDetailPage = lazy(() => import('./pages/RecordDetailPage.jsx'));

export default function App() {
  return (
    <Shell>
      <Suspense fallback={<LoadingBlock label="Loading page…" />}>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/calculator" element={<CalculatorPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/records" element={<RecordsPage />} />
        <Route path="/records/:id" element={<RecordDetailPage />} />
        <Route
          path="*"
          element={
            <EmptyState icon={Compass} title="Page not found" action={<ButtonLink to="/">Go to Overview</ButtonLink>}>
              The page you opened does not exist.
            </EmptyState>
          }
        />
      </Routes>
      </Suspense>
    </Shell>
  );
}
