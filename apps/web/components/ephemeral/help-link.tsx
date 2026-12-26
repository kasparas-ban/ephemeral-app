/** Unlike everything else here, this stays on screen. */
export default function HelpLink() {
  return (
    <p
      role="status"
      className="absolute top-6 right-20 left-6 z-30 text-sm leading-6 text-neutral-600"
    >
      You don&apos;t have to carry this alone. Find someone to talk to:{" "}
      <a
        href="https://findahelpline.com"
        target="_blank"
        rel="noreferrer"
        className="text-neutral-950 underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        findahelpline.com
      </a>
    </p>
  );
}
