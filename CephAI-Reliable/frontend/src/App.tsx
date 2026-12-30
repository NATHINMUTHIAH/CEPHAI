import { useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { useAnalysis } from './hooks/useAnalysis';
import { AboutPage } from './pages/AboutPage';
import { AnalyzePage } from './pages/AnalyzePage';
import { ExperimentalPage } from './pages/ExperimentalPage';
import { GeometryPage } from './pages/GeometryPage';
import { ImageQualityPage } from './pages/ImageQualityPage';
import { LandingPage } from './pages/LandingPage';
import { LandmarksPage } from './pages/LandmarksPage';
import { MethodologyPage } from './pages/MethodologyPage';
import { OverviewPage } from './pages/OverviewPage';
import { ReliabilityPage } from './pages/ReliabilityPage';
import { ResultsPage } from './pages/ResultsPage';
import { fetchHealth, fetchModelsStatus } from './services/api';
import type { HealthResponse, ModelsStatusResponse, PageId } from './types/api';

export function App() {
  const [activePage, setActivePage] = useState<PageId>('landing');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [models, setModels] = useState<ModelsStatusResponse | null>(null);

  const analysisState = useAnalysis();

  useEffect(() => {
    let cancelled = false;
    const loadStatus = async () => {
      try {
        const [h, m] = await Promise.all([fetchHealth(), fetchModelsStatus()]);
        if (!cancelled) {
          setHealth(h);
          setModels(m);
        }
      } catch {
        if (!cancelled) {
          setHealth(null);
          setModels(null);
        }
      }
    };
    void loadStatus();
    const timer = window.setInterval(() => {
      void loadStatus();
    }, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const hasResult = analysisState.analysis?.status === 'completed' && analysisState.analysis.result !== null;

  const renderPage = () => {
    switch (activePage) {
      case 'landing':
        return <LandingPage onNavigate={setActivePage} />;
      case 'overview':
        return <OverviewPage onNavigate={setActivePage} models={models} />;
      case 'analyze':
        return (
          <AnalyzePage
            selectedFile={analysisState.selectedFile}
            previewUrl={analysisState.previewUrl}
            analysis={analysisState.analysis}
            isSubmitting={analysisState.isSubmitting}
            isProcessing={analysisState.isProcessing}
            error={analysisState.error}
            onSelectFile={analysisState.selectFile}
            onStartAnalysis={() => void analysisState.startAnalysis()}
            onClearSession={() => void analysisState.clearSession()}
            onNavigate={setActivePage}
          />
        );
      case 'landmarks':
        return (
          <LandmarksPage
            analysis={analysisState.analysis}
            previewUrl={analysisState.previewUrl}
            onNavigate={setActivePage}
          />
        );
      case 'reliability':
        return (
          <ReliabilityPage
            analysis={analysisState.analysis}
            onNavigate={setActivePage}
          />
        );
      case 'geometry':
        return (
          <GeometryPage
            analysis={analysisState.analysis}
            onNavigate={setActivePage}
          />
        );
      case 'quality':
        return (
          <ImageQualityPage
            analysis={analysisState.analysis}
            onNavigate={setActivePage}
          />
        );
      case 'experimental':
        return (
          <ExperimentalPage
            analysis={analysisState.analysis}
            onNavigate={setActivePage}
          />
        );
      case 'methodology':
        return <MethodologyPage />;
      case 'results':
        return <ResultsPage />;
      case 'about':
        return <AboutPage />;
      default:
        return <LandingPage onNavigate={setActivePage} />;
    }
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      hasResult={hasResult}
      health={health}
    >
      {renderPage()}
    </Layout>
  );
}

export default App;
