// Ilustraciones vectoriales propias (sin imágenes externas que puedan romperse).
const HAIR = {
  fade: 'M22 44c0-20 10-30 28-30s28 10 28 30c-6-8-12-12-28-12s-22 4-28 12z',
  pompadour: 'M18 46c-2-24 12-36 36-34 14 1 24 8 24 22-4-8-12-12-24-12-14 0-26 6-36 24z',
  textured: 'M20 46c0-16 8-30 30-30 18 0 30 12 30 30l-8-8-6 6-6-8-8 8-8-8-8 8-6-6z',
  beard: 'M24 46c0-20 12-28 26-28s26 8 26 28c-4-6-10-8-26-8s-22 2-26 8z',
  combo: 'M20 46c0-18 10-30 30-30s30 12 30 30c-4-8-12-12-30-12s-26 4-30 12z',
  kid: 'M26 46c-2-14 6-24 24-24s26 10 24 24c-6-6-12-8-24-8s-18 2-24 8z',
};
export function Cut({ kind, beard }) {
  return (
    <svg viewBox="0 0 100 100" role="img" aria-hidden="true">
      <circle cx="50" cy="56" r="26" fill="#d9b48a" />
      {beard && <path d="M28 58c2 22 14 30 22 30s20-8 22-30c-6 8-14 10-22 10s-16-2-22-10z" fill="#1b1b1b" />}
      <path d={HAIR[kind]} fill="#1b1b1b" />
      <circle cx="41" cy="55" r="2" fill="#1b1b1b" /><circle cx="59" cy="55" r="2" fill="#1b1b1b" />
    </svg>
  );
}
export const CUTS = [
  { kind: 'fade', title: 'Fade clásico', text: 'Degradado limpio y preciso' },
  { kind: 'pompadour', title: 'Pompadour', text: 'Volumen y carácter' },
  { kind: 'textured', title: 'Texturizado', text: 'Look moderno y natural' },
  { kind: 'beard', title: 'Barba perfilada', text: 'Líneas definidas con navaja', beard: true },
  { kind: 'combo', title: 'Corte + barba', text: 'El servicio completo', beard: true },
  { kind: 'kid', title: 'Corte infantil', text: 'Paciencia y buen estilo' },
];
export const Scissors = () => (
  <svg viewBox="0 0 64 64" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
    <circle cx="16" cy="48" r="8" /><circle cx="16" cy="16" r="8" /><path d="M22 21 58 50M22 43 58 14" />
  </svg>
);
