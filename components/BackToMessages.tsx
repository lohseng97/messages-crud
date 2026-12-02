import Link from "next/link";

/** Phone-only back link to the conversation list. */
export default function BackToMessages({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/messages"
      aria-label="Back to conversations"
      className={`flex h-11 w-11 items-center justify-center rounded-full text-primary sm:hidden ${className}`}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </Link>
  );
}
