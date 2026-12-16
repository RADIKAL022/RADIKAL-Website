'use client';

import './globals.css';
import './prototype.css';

/**
 * Last resort when the layout itself fails (for example the database cannot be reached), so it
 * cannot use any stored content.
 */
export default function GlobalError({ retry }: { error: Error; retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>Something went wrong | RADIKAL</title>
        <main className="section">
          <div className="container" style={{ textAlign: 'center' }}>
            <h1>Something went wrong</h1>
            <p>The website could not be loaded. Please try again in a moment.</p>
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
        </main>
      </body>
    </html>
  );
}
