/**
 * Build an error message from a FastAPI error response. `detail` is either a string
 * or (for redeploy failures) an object like { error, output }.
 */
export const readErrorDetail = async (
  res: Response,
  fallback: string
): Promise<string> => {
  try {
    const body = await res.json();
    const detail = body?.detail;
    if (typeof detail === "string") return `${fallback}: ${detail}`;
    if (detail && typeof detail.error === "string") {
      return `${fallback}: ${detail.error}`;
    }
  } catch {
    // not JSON; fall through
  }
  return `${fallback} (status ${res.status})`;
};
