type ReadResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fields?: string[] };

const statusByError = new Map([
  ["unauthenticated", 401],
  ["forbidden", 403],
  ["notFound", 404],
]);

const privateHeaders = { "Cache-Control": "private, no-store" };
const temporaryD1Messages = [
  "Network connection lost",
  "storage caused object to be reset",
  "reset because its code was updated",
] as const;

function isTemporaryD1Error(error: unknown): boolean {
  for (let depth = 0; error instanceof Error && depth < 5; depth++) {
    const { message, cause } = error;
    if (
      message.startsWith("D1_ERROR:") &&
      temporaryD1Messages.some((fragment) => message.includes(fragment))
    ) {
      return true;
    }
    error = cause;
  }
  return false;
}

export function createReadRoute<T>(
  read: (input: unknown) => Promise<ReadResult<T>>,
) {
  return async function POST(request: Request): Promise<Response> {
    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return Response.json(
        { error: "validation" },
        { status: 400, headers: privateHeaders },
      );
    }

    try {
      const result = await read(input);
      if (result.ok) return Response.json(result.data, { headers: privateHeaders });

      const { error, fields } = result;
      return Response.json(
        { error, fields },
        { status: statusByError.get(error) ?? 400, headers: privateHeaders },
      );
    } catch (error) {
      if (!isTemporaryD1Error(error)) throw error;
      return Response.json(
        { error: "temporarilyUnavailable" },
        { status: 503, headers: privateHeaders },
      );
    }
  };
}
