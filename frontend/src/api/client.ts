import type { ZodType } from "zod";

const messages: Record<number, string> = {
  401: "Требуется действующий ключ Wakapi",
  403: "Недостаточно прав",
  409: "Запись уже существует или недоступна",
  502: "Wakapi недоступен",
};

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api<T>(
  path: string,
  body?: unknown,
  schema?: ZodType<T>,
): Promise<T> {
  const response = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
  };
  if (!response.ok) {
    throw new ApiError(
      response.status,
      messages[response.status] || "Не удалось выполнить запрос",
      data.error,
    );
  }
  if (!schema) return data as T;
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new ApiError(502, "Некорректный ответ сервера");
  }
  return parsed.data;
}
