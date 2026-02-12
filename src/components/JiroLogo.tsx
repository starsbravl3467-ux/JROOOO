import { useEffect, useState } from 'react';

export function JiroLogo({ onComplete }: { onComplete?: () => void }) {
  const [show, setShow] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    setTimeout(() => setShow(true), 100);
    if (onComplete) {
      setTimeout(() => setFadeOut(true), 2500);
      setTimeout(onComplete, 3000);
    }
  }, [onComplete]);

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-[#0a0a1a] transition-opacity duration-500 ${fadeOut ? 'opacity-0' : 'opacity-100'}`}>
      {/* Background grid */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute inset-0" style={{
          backgroundImage: 'linear-gradient(rgba(0, 245, 255, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 245, 255, 0.1) 1px, transparent 1px)',
          backgroundSize: '50px 50px'
        }} />
      </div>

      {/* Rotating rings */}
      <div className="absolute w-80 h-80 rounded-full border border-cyan-500/30 animate-rotate-ring" />
      <div className="absolute w-96 h-96 rounded-full border border-purple-500/20 animate-rotate-ring" style={{ animationDirection: 'reverse', animationDuration: '12s' }} />
      <div className="absolute w-[450px] h-[450px] rounded-full border border-cyan-400/10 animate-rotate-ring" style={{ animationDuration: '16s' }} />

      {/* Main logo */}
      <div className={`relative flex flex-col items-center transition-all duration-1000 ${show ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`}>
        {/* Core orb */}
        <div className="relative mb-8">
          <div className="w-32 h-32 rounded-full bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-600 animate-glow flex items-center justify-center">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-cyan-300 to-blue-500 flex items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <svg className="w-10 h-10 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
                  <path d="M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                </svg>
              </div>
            </div>
          </div>
          {/* Ripple effect */}
          <div className="absolute inset-0 rounded-full border-2 border-cyan-400 animate-ripple" />
          <div className="absolute inset-0 rounded-full border-2 border-cyan-400 animate-ripple" style={{ animationDelay: '0.5s' }} />
        </div>

        {/* JIRO text */}
        <h1 className="text-7xl font-bold tracking-[0.3em] bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-500 bg-clip-text text-transparent neon-text">
          JIRO
        </h1>
        
        {/* Tagline */}
        <p className={`mt-4 text-cyan-300/80 text-lg tracking-widest transition-all duration-1000 delay-500 ${show ? 'opacity-100' : 'opacity-0'}`}>
          AI-АССИСТЕНТ БУДУЩЕГО
        </p>

        {/* Loading bar */}
        <div className="mt-8 w-64 h-1 bg-gray-800 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-cyan-400 to-purple-500 animate-pulse" style={{ width: '100%' }} />
        </div>
      </div>
    </div>
  );
}
