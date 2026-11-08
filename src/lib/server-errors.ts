export function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as {
      error?: unknown;
      status?: unknown;
      unhandled?: unknown;
      message?: unknown;
    };
    return (
      (payload.unhandled === true && payload.message === "HTTPError") ||
      (payload.error === true && payload.status === 500 && payload.unhandled === true)
    );
  } catch {
    return false;
  }
}