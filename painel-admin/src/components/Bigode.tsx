// Logo Resolve — check em degradê (azul → verde → ciano).
// Mantém o nome/prop antigos para não quebrar imports existentes.
export default function Bigode({ cor }: { cor?: string }) {
  return (
    <svg viewBox="0 0 120 100" role="img" aria-label="Resolve">
      <defs>
        <linearGradient id="resolveGradAdmin" x1="12%" y1="88%" x2="88%" y2="12%">
          <stop offset="0%" stopColor={cor || '#2E7DD1'} />
          <stop offset="48%" stopColor={cor ? cor : '#5FB947'} />
          <stop offset="100%" stopColor={cor ? cor : '#37C2E1'} />
        </linearGradient>
      </defs>
      <path
        d="M22 50 L47 78 L99 20"
        fill="none"
        stroke="url(#resolveGradAdmin)"
        strokeWidth="21"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
