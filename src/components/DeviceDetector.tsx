import { useEffect, useState } from 'react';

export type DeviceType = 'desktop' | 'laptop' | 'tablet' | 'smartphone';

interface DeviceInfo {
  type: DeviceType;
  name: string;
  icon: string;
  screen: { width: number; height: number };
}

export function useDeviceDetection(): DeviceInfo {
  const [device, setDevice] = useState<DeviceInfo>({
    type: 'desktop',
    name: 'Персональный компьютер',
    icon: '🖥️',
    screen: { width: window.innerWidth, height: window.innerHeight }
  });

  useEffect(() => {
    const detectDevice = () => {
      const width = window.innerWidth;
      const ua = navigator.userAgent;
      
      let type: DeviceType;
      let name: string;
      let icon: string;

      const isMobile = /Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(ua);
      const isTablet = /(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua);
      
      if (isTablet) {
        type = 'tablet';
        name = 'Планшет';
        icon = '📲';
      } else if (isMobile) {
        type = 'smartphone';
        name = 'Смартфон';
        icon = '📱';
      } else if (width < 1024) {
        // Fallback for small screens if UA detection fails or for small desktop windows
        type = 'laptop';
        name = 'Ноутбук';
        icon = '💻';
      } else {
        type = 'desktop';
        name = 'Персональный компьютер';
        icon = '🖥️';
      }

      setDevice({
        type,
        name,
        icon,
        screen: { width, height: window.innerHeight }
      });
    };

    detectDevice();
    window.addEventListener('resize', detectDevice);
    return () => window.removeEventListener('resize', detectDevice);
  }, []);

  return device;
}

export function DeviceCard({ device }: { device: DeviceInfo }) {
  return (
    <div className="glass rounded-2xl p-6 animate-slide-up">
      <div className="flex items-center gap-4">
        <div className="text-5xl animate-float">{device.icon}</div>
        <div>
          <p className="text-cyan-300/60 text-sm">Определено устройство:</p>
          <h3 className="text-2xl font-bold text-white">{device.name}</h3>
          <p className="text-cyan-400/60 text-sm mt-1">
            {device.screen.width} × {device.screen.height} px
          </p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <span className="px-3 py-1 rounded-full bg-green-500/20 text-green-400 text-xs border border-green-500/30">
          ● Голосовой режим активен
        </span>
      </div>
    </div>
  );
}
