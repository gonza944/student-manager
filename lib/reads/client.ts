class TemporaryReadError extends Error {}

const retryDelays = [300, 600] as const;

export const appReadRetryOptions = {
  retry: (failureCount: number, error: unknown) =>
    failureCount < retryDelays.length && error instanceof TemporaryReadError,
  retryDelay: (failureCount: number) =>
    retryDelays[failureCount] ?? retryDelays[1],
};

export async function readAppData<T>(
  path: `/api/reads/${string}`,
  input: unknown,
  schema: { parse: (data: unknown) => T },
  signal: AbortSignal,
): Promise<T> {
  const body = JSON.stringify(input);
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      mode: "same-origin",
      headers: { "Content-Type": "application/json" },
      body,
      signal,
    });
  } catch (error) {
    if (!signal.aborted && error instanceof TypeError) {
      throw new TemporaryReadError("Read request could not reach the server.", {
        cause: error,
      });
    }
    throw error;
  }

  if ([502, 503, 504].includes(response.status)) {
    throw new TemporaryReadError(
      `Read request failed with HTTP ${response.status}.`,
    );
  }
  if (!response.ok) {
    throw new Error(`Read request failed with HTTP ${response.status}.`);
  }
  return schema.parse(await response.json());
}
