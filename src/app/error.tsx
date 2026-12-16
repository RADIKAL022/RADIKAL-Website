'use client';

/** Shown instead of a page that failed to load; the header and footer stay. */
export default function PageError({ retry }: { error: Error; retry: () => void }) {
  return (
    <section className="section" aria-labelledby="error-title">
      <div className="container" style={{ textAlign: 'center' }}>
        <h1 id="error-title">Something went wrong</h1>
        <p>This page could not be loaded. Please try again.</p>
        <p style={{ marginTop: 24 }}>
          <button
            type="button"
            className="btn btn--solid"
            onClick={() => {
              retry();
            }}
          >
            Try again
          </button>
        </p>
      </div>
    </section>
  );
}
