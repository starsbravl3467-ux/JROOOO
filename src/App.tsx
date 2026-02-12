import { useState, useEffect } from 'react';
import SplashScreen from './components/SplashScreen';
import PrivacyPolicy from './components/PrivacyPolicy';
import Auth, { UserData } from './components/Auth';
import Onboarding from './components/Onboarding';
import ChatInterface from './components/ChatInterface';
import AdminPanel from './components/AdminPanel';
import { hashPassword, logSecurityEvent } from './utils/security';

type AppState = 'splash' | 'privacy' | 'auth' | 'onboarding' | 'main';

// Константы для админа
const ADMIN_NAME = 'Soul';
const ADMIN_EMAIL = 'soul@jiro.admin';
const ADMIN_PASSWORD = 'daraxt2012';

function App() {
  const [appState, setAppState] = useState<AppState>('splash');
  const [user, setUser] = useState<UserData | null>(null);
  const [splashComplete, setSplashComplete] = useState(false);

  // Создаём или обновляем аккаунт администратора
  useEffect(() => {
    const createAdminAccount = async () => {
      const users = JSON.parse(localStorage.getItem('jiro_users') || '[]');
      const adminIndex = users.findIndex((u: { email: string }) => u.email === ADMIN_EMAIL);
      
      const passwordData = await hashPassword(ADMIN_PASSWORD);
      const adminUser = {
        id: 'admin_soul_001',
        name: ADMIN_NAME,
        email: ADMIN_EMAIL,
        passwordHash: passwordData.hash,
        passwordSalt: passwordData.salt,
        passwordIterations: passwordData.iterations,
        passwordVersion: passwordData.version,
        isAdmin: true,
        createdAt: new Date().toISOString()
      };
      
      if (adminIndex === -1) {
        // Создаём нового админа
        users.push(adminUser);
        logSecurityEvent('info', 'Admin account created', ADMIN_NAME);
      } else {
        // Обновляем пароль существующего админа
        users[adminIndex] = { 
          ...users[adminIndex], 
          passwordHash: passwordData.hash, 
          passwordSalt: passwordData.salt,
          passwordIterations: passwordData.iterations,
          passwordVersion: passwordData.version
        };
        logSecurityEvent('info', 'Admin password updated', ADMIN_NAME);
      }
      
      localStorage.setItem('jiro_users', JSON.stringify(users));
    };
    createAdminAccount();
  }, []);

  // Handle splash screen completion
  const handleSplashComplete = () => {
    setSplashComplete(true);
  };

  // Determine next state after splash
  useEffect(() => {
    if (!splashComplete) return;

    const savedUser = localStorage.getItem('jiro_current_user');
    const hasAcceptedPrivacy = localStorage.getItem('jiro_privacy_accepted');
    const hasCompletedOnboarding = localStorage.getItem('jiro_onboarding_completed');

    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }

    if (!hasAcceptedPrivacy) {
      setAppState('privacy');
    } else if (!savedUser) {
      setAppState('auth');
    } else if (!hasCompletedOnboarding) {
      setAppState('onboarding');
    } else {
      setAppState('main');
    }
  }, [splashComplete]);

  const handlePrivacyAccept = () => {
    localStorage.setItem('jiro_privacy_accepted', 'true');
    setAppState('auth');
  };

  const handleLogin = (userData: UserData) => {
    setUser(userData);
    const hasCompletedOnboarding = localStorage.getItem('jiro_onboarding_completed');
    if (hasCompletedOnboarding) {
      setAppState('main');
    } else {
      setAppState('onboarding');
    }
  };

  const handleOnboardingComplete = () => {
    localStorage.setItem('jiro_onboarding_completed', 'true');
    setAppState('main');
  };

  const handleLogout = () => {
    localStorage.removeItem('jiro_current_user');
    setUser(null);
    setAppState('auth');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-slate-900 to-black">
      {appState === 'splash' && <SplashScreen onComplete={handleSplashComplete} />}
      {appState === 'privacy' && <PrivacyPolicy onAccept={handlePrivacyAccept} />}
      {appState === 'auth' && <Auth onLogin={handleLogin} />}
      {appState === 'onboarding' && <Onboarding onComplete={handleOnboardingComplete} />}
      {appState === 'main' && user && (
        <MainApp user={user} onLogout={handleLogout} />
      )}
    </div>
  );
}

// Проверка, является ли пользователь администратором
function isAdmin(user: UserData): boolean {
  return user.name === ADMIN_NAME;
}

// Main application component
function MainApp({ user, onLogout }: { user: UserData; onLogout: () => void }) {
  const [showProfile, setShowProfile] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const userIsAdmin = isAdmin(user);

  return (
    <div className="relative min-h-screen">
      {/* User profile button */}
      <button
        onClick={() => setShowProfile(!showProfile)}
        className={`absolute top-4 right-4 z-50 w-10 h-10 rounded-full flex items-center justify-center text-white font-bold hover:opacity-90 transition-all ${
          userIsAdmin
            ? 'bg-gradient-to-r from-red-500 to-orange-500'
            : 'bg-gradient-to-r from-cyan-500 to-purple-500'
        }`}
      >
        {user.name.charAt(0).toUpperCase()}
      </button>

      {/* Admin badge */}
      {userIsAdmin && (
        <div className="absolute top-4 right-16 z-50">
          <button
            onClick={() => setShowAdminPanel(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-medium hover:bg-red-500/30 transition-all"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            ADMIN
          </button>
        </div>
      )}

      {/* Profile dropdown */}
      {showProfile && (
        <div className="absolute top-16 right-4 z-50 w-72 bg-gray-900/95 backdrop-blur-xl rounded-2xl border border-white/10 p-4 shadow-2xl">
          <div className="flex items-center gap-3 mb-4 pb-4 border-b border-white/10">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-xl ${
              userIsAdmin
                ? 'bg-gradient-to-r from-red-500 to-orange-500'
                : 'bg-gradient-to-r from-cyan-500 to-purple-500'
            }`}>
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-white font-medium flex items-center gap-2">
                {user.name}
                {userIsAdmin && (
                  <span className="text-xs bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded-full border border-red-500/30">ADMIN</span>
                )}
              </p>
              <p className="text-gray-400 text-sm">{user.email}</p>
            </div>
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-gray-400 text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span>Регистрация: {new Date(user.createdAt).toLocaleDateString('ru-RU')}</span>
            </div>
          </div>

          {/* Admin Panel Button */}
          {userIsAdmin && (
            <button
              onClick={() => { setShowAdminPanel(true); setShowProfile(false); }}
              className="w-full mt-4 py-2 rounded-xl bg-red-500/20 text-red-400 font-medium hover:bg-red-500/30 transition-all flex items-center justify-center gap-2 border border-red-500/30"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              Админ панель
            </button>
          )}

          <button
            onClick={onLogout}
            className="w-full mt-3 py-2 rounded-xl bg-gray-700/50 text-gray-400 font-medium hover:bg-gray-700 transition-all flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Выйти
          </button>
        </div>
      )}

      {/* Close profile on outside click */}
      {showProfile && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setShowProfile(false)}
        />
      )}

      {/* Admin Panel */}
      <AdminPanel
        isOpen={showAdminPanel}
        onClose={() => setShowAdminPanel(false)}
      />

      {/* Main chat interface */}
      <ChatInterface userName={user.name} />
    </div>
  );
}

export default App;
