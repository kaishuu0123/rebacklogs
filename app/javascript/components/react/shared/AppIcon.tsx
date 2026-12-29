const DOTS: [number, number, number][] = [
  [10.53, 10.53, 0.59],
  [25.87, 10.53, 0.39],
  [41.2, 10.53, 0.18],
  [10.53, 25.87, 0.8],
  [25.87, 25.87, 0.59],
  [41.2, 25.87, 0.39],
  [10.53, 41.2, 1],
  [25.87, 41.2, 0.8],
  [41.2, 41.2, 0.59],
];

export default function AppIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" style={{ fill: 'var(--primary)' }} />
      {DOTS.map(([x, y, opacity]) => (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width="12.27"
          height="12.27"
          rx="3.68"
          opacity={opacity}
          style={{ fill: 'var(--primary-foreground)' }}
        />
      ))}
    </svg>
  );
}
