/**
 * Beeldmerk van Diploboard: een tafel van bovenaf met drie zetels. De tafel en
 * zetels nemen de tekstkleur over, het vlak eromheen de achtergrondklasse.
 * Dezelfde vorm staat als favicon in app/icon.svg.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 34 34" aria-hidden="true" className={className} fill="currentColor">
      <path d="M9 10h6a7 7 0 0 1 0 14H9z" />
      <circle cx="26" cy="11" r="2" />
      <circle cx="28" cy="17" r="2" />
      <circle cx="26" cy="23" r="2" />
    </svg>
  );
}
