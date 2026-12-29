/** Le petit cercle qui tourne pendant qu'un CV « se génère ». */
export function Spinner() {
  return (
    <svg
      viewBox="0 0 13 13"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      aria-hidden="true"
      className="size-[13px] animate-spin"
    >
      <circle cx="6.5" cy="6.5" r="5" className="opacity-20" />
      <path d="M6.5 1.5a5 5 0 0 1 5 5" />
    </svg>
  );
}
