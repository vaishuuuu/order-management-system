"use client";

// Shown if a page crashes while rendering, instead of a blank screen.
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel">
      <h1>Something went wrong</h1>
      <p>The page hit an unexpected error. Please try again.</p>
      <button onClick={reset}>Try again</button>
    </div>
  );
}
