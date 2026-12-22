import React, { useEffect, useRef, useState } from 'react';

export function AnimatedNumber({ value, format = v => String(v), duration = 520 }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === target) return;
    if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = now => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startVal + (target - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else {
        currentRef.current = target;
        setDisplay(target);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return <>{format(display)}</>;
}

export function TiltCard({ as: Tag = 'section', className = '', children, maxTilt = 3.5, ...props }) {
  const ref = useRef(null);
  const onMove = e => {
    if (e.pointerType === 'touch') return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    el.style.setProperty('--rx', `${((0.5 - py) * maxTilt).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${((px - 0.5) * maxTilt).toFixed(2)}deg`);
    el.classList.add('is-tilting');
  };
  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.classList.remove('is-tilting');
  };
  return (
    <Tag ref={ref} className={`tilt-card ${className}`} onPointerMove={onMove} onPointerLeave={onLeave} {...props}>
      {children}
    </Tag>
  );
}

const BURST_COLORS = ['#00f5d4', '#ff2a85', '#a855f7', '#ffbe0b', '#38bdf8', '#00f5a0'];
const BURST_PIECES = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2 + (i % 3) * 0.14;
  const distance = 90 + (i % 4) * 55;
  return {
    id: i,
    tx: `${Math.cos(angle) * distance}px`,
    ty: `${Math.sin(angle) * distance - 40}px`,
    rot: `${(i % 2 ? 1 : -1) * (160 + i * 24)}deg`,
    color: BURST_COLORS[i % BURST_COLORS.length],
    size: 6 + (i % 4) * 2,
    delay: `${(i % 5) * 18}ms`,
    shape: i % 3 === 0 ? 'circle' : i % 3 === 1 ? 'pill' : 'diamond',
  };
});

export function BurstOverlay({ burstId }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (!burstId) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    setActive(burstId);
    const timer = setTimeout(() => setActive(0), 1050);
    return () => clearTimeout(timer);
  }, [burstId]);

  if (!active) return null;
  return (
    <div className="burst-layer" aria-hidden="true" key={active}>
      <div className="burst-origin">
        {BURST_PIECES.map(p => (
          <span
            key={p.id}
            className={`burst-piece ${p.shape}`}
            style={{
              '--tx': p.tx,
              '--ty': p.ty,
              '--rot': p.rot,
              '--c': p.color,
              '--sz': `${p.size}px`,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function CosmicBackdrop() {
  return (
    <div className="cosmic-backdrop" aria-hidden="true">
      <div className="aurora-orb orb-1" />
      <div className="aurora-orb orb-2" />
      <div className="aurora-orb orb-3" />
      <div className="cyber-grid" />
      <div className="sparkle-field">
        <span /><span /><span /><span /><span /><span /><span /><span />
      </div>
    </div>
  );
}
