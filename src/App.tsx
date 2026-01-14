
import { useState, useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { WelcomeScreen } from './components/WelcomeScreen';
import { AppRoutes } from './routes';
import { BottomNavigation } from './components/BottomNavigation';
import { AdBanner } from './components/AdBanner';
import { excelService } from './services/ExcelService';
import { App as CapApp } from '@capacitor/app';
import { AutoSaveService } from './services/AutoSaveService';
import { AdMobService } from './services/AdMobService';

function App() {
  const [isInitialized, setIsInitialized] = useState<boolean | null>(null);

  // URL Scheme Setup - Must be at top level
  useEffect(() => {
    CapApp.addListener('appUrlOpen', async (event) => {
      if (event.url.includes('budgetbook://add')) {
        try {
          const message = await AutoSaveService.processUrl(event.url);
          alert(message);
          window.location.reload();
        } catch (error) {
          alert(`保存エラー: ${error instanceof Error ? error.message : '不明なエラー'}`);
        }
      }
    });
  }, []);

  useEffect(() => {
    checkFileExistance();
  }, []);

  // AdMob初期化
  useEffect(() => {
    AdMobService.initialize();
  }, []);

  const checkFileExistance = async () => {
    const exists = await excelService.exists();
    setIsInitialized(exists);
  };

  if (isInitialized === null) {
    // Checking...
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="animate-spin" style={{ width: '2rem', height: '2rem', border: '3px solid var(--color-accent)', borderTopColor: 'transparent', borderRadius: '50%' }}></div>
      </div>
    );
  }

  if (!isInitialized) {
    return <WelcomeScreen onComplete={() => setIsInitialized(true)} />;
  }

  return (
    <BrowserRouter>
      <AppRoutes />
      <AdBanner />
      <BottomNavigation />
    </BrowserRouter>
  );
}

export default App;
