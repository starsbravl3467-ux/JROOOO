import { useState } from 'react';
import { 
  hashPassword, 
  verifyPassword,
  verifyLegacyPassword,
  checkLoginAttempts, 
  recordFailedLogin, 
  clearLoginAttempts,
  isValidEmail,
  validatePassword,
  logSecurityEvent 
} from '../utils/security';

interface AuthProps {
  onLogin: (user: UserData) => void;
}

export interface UserData {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  createdAt: string;
}

// Удален неиспользуемый интерфейс StoredUser

export default function Auth({ onLogin }: AuthProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Используем isValidEmail из security.ts вместо локальной функции

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    // Валидация email
    if (!isValidEmail(email)) {
      setError('Введите корректный email');
      setIsLoading(false);
      return;
    }

    // Валидация пароля
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      setError(passwordValidation.errors[0]);
      setIsLoading(false);
      return;
    }

    if (isLogin) {
      // Проверяем блокировку попыток входа
      const loginCheck = checkLoginAttempts(email);
      if (!loginCheck.allowed) {
        setError(`Слишком много попыток. Повторите через ${loginCheck.retryAfter} секунд`);
        setIsLoading(false);
        return;
      }

      // Login logic
      const users = JSON.parse(localStorage.getItem('jiro_users') || '[]');
      const user = users.find((u: { email: string }) => u.email === email);
      
      if (!user) {
        recordFailedLogin(email);
        logSecurityEvent('warning', 'Login attempt for non-existent user', email);
        setError('Пользователь не найден');
        setIsLoading(false);
        return;
      }

      // Проверка пароля (поддержка старого и нового формата)
      let isPasswordValid = false;
      
      if (user.passwordHash && user.passwordSalt && user.passwordIterations) {
        // Новый формат PBKDF2
        isPasswordValid = await verifyPassword(password, {
          hash: user.passwordHash,
          salt: user.passwordSalt,
          iterations: user.passwordIterations,
          version: user.passwordVersion || 2
        });
      } else if (user.passwordHash && user.passwordSalt) {
        // Старый формат SHA-256
        isPasswordValid = await verifyLegacyPassword(password, user.passwordHash, user.passwordSalt);
        
        // Обновляем на новый формат при успешном входе
        if (isPasswordValid) {
          const passwordData = await hashPassword(password);
          user.passwordHash = passwordData.hash;
          user.passwordSalt = passwordData.salt;
          user.passwordIterations = passwordData.iterations;
          user.passwordVersion = passwordData.version;
          localStorage.setItem('jiro_users', JSON.stringify(users));
          logSecurityEvent('auth', 'Password upgraded to PBKDF2 format', email);
        }
      } else if (user.password) {
        // Старый формат (base64) - для совместимости
        isPasswordValid = user.password === btoa(password);
        
        // Обновляем на новый формат при успешном входе
        if (isPasswordValid) {
          const passwordData = await hashPassword(password);
          user.passwordHash = passwordData.hash;
          user.passwordSalt = passwordData.salt;
          user.passwordIterations = passwordData.iterations;
          user.passwordVersion = passwordData.version;
          delete user.password;
          localStorage.setItem('jiro_users', JSON.stringify(users));
          logSecurityEvent('auth', 'Password upgraded to PBKDF2 format', email);
        }
      }

      if (!isPasswordValid) {
        recordFailedLogin(email);
        logSecurityEvent('warning', 'Failed login attempt', email);
        setError(`Неверный пароль. Осталось попыток: ${(loginCheck.remainingAttempts || 5) - 1}`);
        setIsLoading(false);
        return;
      }

      // Успешный вход
      clearLoginAttempts(email);
      logSecurityEvent('auth', 'Successful login', email);

      const userData: UserData = {
        id: user.id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        createdAt: user.createdAt
      };

      localStorage.setItem('jiro_current_user', JSON.stringify(userData));
      onLogin(userData);
    } else {
      // Register logic
      if (!name.trim()) {
        setError('Введите ваше имя');
        setIsLoading(false);
        return;
      }

      if (name.trim().length < 2) {
        setError('Имя слишком короткое');
        setIsLoading(false);
        return;
      }

      if (password !== confirmPassword) {
        setError('Пароли не совпадают');
        setIsLoading(false);
        return;
      }

      const users = JSON.parse(localStorage.getItem('jiro_users') || '[]');
      
      if (users.find((u: { email: string }) => u.email === email)) {
        setError('Пользователь с таким email уже существует');
        setIsLoading(false);
        return;
      }

      // Хешируем пароль с PBKDF2
      const passwordData = await hashPassword(password);

      const newUser = {
        id: Date.now().toString(),
        name: name.trim(),
        email,
        passwordHash: passwordData.hash,
        passwordSalt: passwordData.salt,
        passwordIterations: passwordData.iterations,
        passwordVersion: passwordData.version,
        createdAt: new Date().toISOString()
      };

      users.push(newUser);
      localStorage.setItem('jiro_users', JSON.stringify(users));
      
      logSecurityEvent('auth', 'New user registered', email);

      const userData: UserData = {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        createdAt: newUser.createdAt
      };

      localStorage.setItem('jiro_current_user', JSON.stringify(userData));
      onLogin(userData);
    }

    setIsLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-gray-900 via-slate-900 to-black flex flex-col items-center justify-center p-6 overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl animate-pulse"></div>
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="relative inline-block">
            <div className="w-20 h-20 rounded-full bg-gradient-to-r from-cyan-500 to-purple-500 flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl font-bold text-white">J</span>
            </div>
            <div className="absolute inset-0 rounded-full border-2 border-cyan-400/50 animate-ping"></div>
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
            JIRO
          </h1>
          <p className="text-gray-400 text-sm mt-1">AI Assistant by Soul</p>
        </div>

        {/* Auth form */}
        <div className="bg-white/5 backdrop-blur-xl rounded-3xl border border-white/10 p-6">
          {/* Tabs */}
          <div className="flex mb-6 bg-white/5 rounded-xl p-1">
            <button
              onClick={() => { setIsLogin(true); setError(''); }}
              className={`flex-1 py-2 rounded-lg font-medium transition-all ${
                isLogin 
                  ? 'bg-gradient-to-r from-cyan-500 to-purple-500 text-white' 
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Вход
            </button>
            <button
              onClick={() => { setIsLogin(false); setError(''); }}
              className={`flex-1 py-2 rounded-lg font-medium transition-all ${
                !isLogin 
                  ? 'bg-gradient-to-r from-cyan-500 to-purple-500 text-white' 
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Регистрация
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-gray-400 text-sm mb-2">Ваше имя</label>
                <div className="relative">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Как вас зовут?"
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 transition-all"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-gray-400 text-sm mb-2">Email</label>
              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-gray-400 text-sm mb-2">Пароль</label>
              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Минимум 6 символов"
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 transition-all"
                />
              </div>
            </div>

            {!isLogin && (
              <div>
                <label className="block text-gray-400 text-sm mb-2">Подтвердите пароль</label>
                <div className="relative">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Повторите пароль"
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 transition-all"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 flex items-center gap-2">
                <svg className="w-5 h-5 text-red-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-red-400 text-sm">{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-500 text-white font-bold text-lg hover:opacity-90 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>Загрузка...</span>
                </>
              ) : (
                <>
                  {isLogin ? (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                      </svg>
                      <span>Войти в JIRO</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                      </svg>
                      <span>Создать аккаунт</span>
                    </>
                  )}
                </>
              )}
            </button>
          </form>

          {isLogin && (
            <p className="text-center text-gray-500 text-sm mt-4">
              Нет аккаунта?{' '}
              <button
                onClick={() => { setIsLogin(false); setError(''); }}
                className="text-cyan-400 hover:underline"
              >
                Зарегистрируйтесь
              </button>
            </p>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-gray-600 text-xs mt-6">
          JIRO — ваш персональный AI-помощник будущего
        </p>
      </div>
    </div>
  );
}
