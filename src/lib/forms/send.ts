/** Browser side of /api/forms, in the shape `Form`'s `onValid` returns. */
export async function sendForm(
  body: Record<string, string | boolean>,
): Promise<string | { error: string }> {
  const failed = { error: 'We could not send this. Please try again later.' };
  try {
    const response = await fetch('/api/forms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = (await response.json()) as { message?: string; error?: string };
    if (response.ok && result.message) return result.message;
    return result.error ? { error: result.error } : failed;
  } catch {
    return failed;
  }
}
