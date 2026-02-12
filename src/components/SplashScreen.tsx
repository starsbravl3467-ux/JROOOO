import { useState, useEffect } from 'react';

interface SplashScreenProps {
  onComplete?: () => void;
}

export default function SplashScreen({ onComplete }: SplashScreenProps) {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 500),
      setTimeout(() => setPhase(2), 1500),
      setTimeout(() => setPhase(3), 2500),
      setTimeout(() => setPhase(4), 3500),
      setTimeout(() => onComplete?.(), 4500),
    ];

    return () => timers.forEach(t => clearTimeout(t));
  }, [onComplete]);

  return (
    <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden">
      {/* Background grid */}
      <div className="absolute inset-0 opacity-20">
        <div 
          className="absolute inset-0"
          style={{
            backgroundImage: `
              linear-gradient(rgba(6, 182, 212, 0.1) 1px, transparent 1px),
              linear-gradient(90deg, rgba(6, 182, 212, 0.1) 1px, transparent 1px)
            `,
            backgroundSize: '50px 50px'
          }}
        />
      </div>

      {/* Animated circles */}
      <div className={`absolute transition-all duration-1000 ${phase >= 1 ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`}>
        <div className="w-96 h-96 rounded-full border border-cyan-500/20 animate-ping" style={{ animationDuration: '3s' }} />
      </div>
      <div className={`absolute transition-all duration-1000 delay-200 ${phase >= 1 ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`}>
        <div className="w-72 h-72 rounded-full border border-purple-500/30 animate-ping" style={{ animationDuration: '2.5s' }} />
      </div>
      <div className={`absolute transition-all duration-1000 delay-400 ${phase >= 1 ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`}>
        <div className="w-48 h-48 rounded-full border border-cyan-400/40 animate-ping" style={{ animationDuration: '2s' }} />
      </div>

      {/* Main content */}
      <div className="relative z-10 flex flex-col items-center">
        {/* Logo circle */}
        <div className={`relative transition-all duration-1000 ${phase >= 1 ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`}>
          {/* Outer ring */}
          <div className={`absolute -inset-8 rounded-full transition-all duration-1000 ${phase >= 2 ? 'opacity-100' : 'opacity-0'}`}>
            <div className="w-full h-full rounded-full border-2 border-transparent animate-spin" 
              style={{ 
                animationDuration: '4s',
                background: 'linear-gradient(45deg, transparent 40%, rgba(6, 182, 212, 0.5) 50%, transparent 60%)',
                WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
                padding: '2px',
                borderRadius: '100%'
              }}
            />
          </div>

          {/* Middle ring */}
          <div className={`absolute -inset-4 rounded-full transition-all duration-1000 ${phase >= 2 ? 'opacity-100' : 'opacity-0'}`}>
            <div className="w-full h-full rounded-full border border-purple-500/50 animate-spin" style={{ animationDuration: '3s', animationDirection: 'reverse' }} />
          </div>

          {/* Main logo container */}
          <div className="w-32 h-32 rounded-full bg-gradient-to-br from-cyan-500 via-purple-600 to-pink-500 p-1 shadow-2xl shadow-cyan-500/50">
            <div className="w-full h-full rounded-full bg-gray-900 flex items-center justify-center">
              <svg className={`w-16 h-16 text-cyan-400 transition-all duration-500 ${phase >= 1 ? 'scale-100' : 'scale-0'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            </div>
          </div>
        </div>

        {/* JIRO text */}
        <div className={`mt-12 transition-all duration-1000 ${phase >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
          <h1 className="text-6xl font-bold tracking-wider">
            <span className="bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 bg-clip-text text-transparent">
              JIRO
            </span>
          </h1>
        </div>

        {/* Subtitle */}
        <div className={`mt-4 transition-all duration-1000 ${phase >= 3 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
          <p className="text-xl text-gray-400 tracking-widest uppercase">
            AI Voice Assistant
          </p>
        </div>

        {/* Loading bar */}
        <div className={`mt-12 w-64 transition-all duration-500 ${phase >= 3 ? 'opacity-100' : 'opacity-0'}`}>
          <div className="h-1 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-cyan-500 via-purple-500 to-pink-500 rounded-full transition-all duration-1000"
              style={{ width: phase >= 4 ? '100%' : '0%' }}
            />
          </div>
          <p className={`text-center text-sm text-gray-500 mt-4 transition-all duration-500 ${phase >= 4 ? 'opacity-100' : 'opacity-0'}`}>
            Инициализация завершена
          </p>
        </div>

        {/* Particles */}
        {phase >= 2 && (
          <div className="absolute inset-0 pointer-events-none">
            {[...Array(20)].map((_, i) => (
              <div
                key={i}
                className="absolute w-1 h-1 bg-cyan-400 rounded-full animate-pulse"
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  animationDelay: `${Math.random() * 2}s`,
                  animationDuration: `${1 + Math.random() * 2}s`
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Corner decorations */}
      <div className={`absolute top-8 left-8 transition-all duration-1000 ${phase >= 2 ? 'opacity-100' : 'opacity-0'}`}>
        <div className="w-16 h-16 border-l-2 border-t-2 border-cyan-500/30" />
      </div>
      <div className={`absolute top-8 right-8 transition-all duration-1000 ${phase >= 2 ? 'opacity-100' : 'opacity-0'}`}>
        <div className="w-16 h-16 border-r-2 border-t-2 border-cyan-500/30" />
      </div>
      <div className={`absolute bottom-8 left-8 transition-all duration-1000 ${phase >= 2 ? 'opacity-100' : 'opacity-0'}`}>
        <div className="w-16 h-16 border-l-2 border-b-2 border-purple-500/30" />
      </div>
      <div className={`absolute bottom-8 right-8 transition-all duration-1000 ${phase >= 2 ? 'opacity-100' : 'opacity-0'}`}>
        <div className="w-16 h-16 border-r-2 border-b-2 border-purple-500/30" />
      </div>
    </div>
  );
}
