// Grappie, the friendly interviewer character. Pure CSS: eyes move, blink, and the mouth "talks".
import { useEffect, useState } from 'react';

export default function GrappieFace({ talking = false, size = 120 }: { talking?: boolean; size?: number }) {
  const [blink, setBlink] = useState(false);
  const [look, setLook] = useState({ x: 0, y: 0 });

  useEffect(() => {
    let timer: number;
    const scheduleBlink = () => {
      timer = window.setTimeout(() => {
        setBlink(true);
        window.setTimeout(() => setBlink(false), 140);
        scheduleBlink();
      }, 2500 + Math.random() * 3000);
    };
    scheduleBlink();
    const move = window.setInterval(() => setLook({ x: Math.random() * 6 - 3, y: Math.random() * 4 - 2 }), 1800);
    return () => {
      clearTimeout(timer);
      clearInterval(move);
    };
  }, []);

  const eye = size * 0.2;
  return (
    <div
      aria-hidden
      className="relative flex flex-col items-center justify-center rounded-[38%] bg-gradient-to-br from-brand-500 to-indigo-600 shadow-lg shadow-brand-500/30"
      style={{ width: size, height: size }}
    >
      <div className="flex" style={{ gap: size * 0.14, marginBottom: size * 0.08 }}>
        {[0, 1].map((i) => (
          <div
            key={i}
            className="flex items-center justify-center rounded-full bg-white transition-transform duration-100"
            style={{ width: eye, height: eye, transform: blink ? 'scaleY(0.1)' : 'none' }}
          >
            <div
              className="rounded-full bg-slate-900 transition-transform duration-700"
              style={{ width: eye * 0.5, height: eye * 0.5, transform: `translate(${look.x}px, ${look.y}px)` }}
            />
          </div>
        ))}
      </div>
      <div
        className={`rounded-b-full bg-white/90 ${talking ? 'animate-talk' : ''}`}
        style={{ width: size * 0.28, height: size * 0.1 }}
      />
    </div>
  );
}
