export class ApiClientError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch {
    throw new ApiClientError("Нет соединения с сервером. Проверьте сеть.", 0);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Ответ без JSON — ниже вернём общую ошибку.
  }

  if (!response.ok) {
    const data = payload as { error?: string; code?: string } | null;
    throw new ApiClientError(
      data?.error ?? "Запрос не выполнен. Попробуйте ещё раз.",
      response.status,
      data?.code,
    );
  }

  return payload as T;
}
