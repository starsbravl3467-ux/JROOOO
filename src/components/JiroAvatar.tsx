import { useState, useEffect } from 'react';

interface JiroAvatarProps {
  isListening?: boolean;
  isThinking?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function JiroAvatar({ isListening = false, isThinking = false, size = 'md' }: JiroAvatarProps) {
  const [pulseIntensity, setPulseIntensity] = useState(1);

  useEffect(() => {
    if (isListening) {
      const interval = setInterval(() => {
        setPulseIntensity(0.8 + Math.random() * 0.4);
      }, 100);
      return () => clearInterval(interval);
    }
  }, [isListening]);

  const sizeClasses = {
    sm: 'w-16 h-16',
    md: 'w-24 h-24',
    lg: 'w-32 h-32'
  };

  const innerSize = {
    sm: 'w-12 h-12',
    md: 'w-18 h-18',
    lg: 'w-24 h-24'
  };

  return (
    <div className="relative flex items-center justify-center">
      {/* Outer glow rings */}
      <div className={`absolute ${sizeClasses[size]} rounded-full border-2 border-cyan-400/30 animate-pulse`} />
      <div className={`absolute ${sizeClasses[size]} scale-125 rounded-full border border-purple-400/20 animate-rotate-ring`} style={{ animationDuration: '6s' }} />
      <div className={`absolute ${sizeClasses[size]} scale-150 rounded-full border border-cyan-400/10 animate-rotate-ring`} style={{ animationDuration: '10s', animationDirection: 'reverse' }} />
      
      {/* Main orb */}
      <div 
        className={`${sizeClasses[size]} rounded-full bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-600 flex items-center justify-center transition-all duration-200`}
        style={{
          boxShadow: `0 0 ${30 * pulseIntensity}px rgba(0, 245, 255, 0.5), 0 0 ${60 * pulseIntensity}px rgba(138, 43, 226, 0.3)`,
          transform: `scale(${isListening ? pulseIntensity : 1})`
        }}
      >
        {/* Inner orb */}
        <div className={`${innerSize[size]} rounded-full bg-gradient-to-br from-cyan-300/80 to-blue-400/80 backdrop-blur-sm flex items-center justify-center`}>
          {/* Core */}
          <div className="relative">
            {isThinking ? (
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
                <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
              </div>
            ) : isListening ? (
              <div className="flex items-end gap-0.5 h-8">
                {[...Array(5)].map((_, i) => (
                  <div
                    key={i}
                    className="w-1.5 bg-white rounded-full transition-all duration-100"
                    style={{ height: `${Math.random() * 100}%`, minHeight: '20%' }}
                  />
                ))}
              </div>
            ) : (
              <svg className="w-8 h-8 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="12" cy="12" r="3" fill="currentColor" />
                <path d="M12 5V3M12 21v-2M5 12H3M21 12h-2" />
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* Listening ripples */}
      {isListening && (
        <>
          <div className={`absolute ${sizeClasses[size]} rounded-full border-2 border-cyan-400 animate-ripple`} />
          <div className={`absolute ${sizeClasses[size]} rounded-full border-2 border-cyan-400 animate-ripple`} style={{ animationDelay: '0.5s' }} />
        </>
      )}
    </div>
  );
}
