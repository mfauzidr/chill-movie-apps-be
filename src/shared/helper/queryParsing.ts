import { AppError } from "./appError";

export const parseQueryObject = (
  query: unknown,
  allowedFields: ReadonlySet<string>,
): Record<string, unknown> => {
  if (query === null || typeof query !== "object" || Array.isArray(query)) {
    throw new AppError("INVALID_QUERY", "Invalid query parameters", 400);
  }

  const values = query as Record<string, unknown>;
  for (const [key, value] of Object.entries(values)) {
    if (!allowedFields.has(key)) {
      throw new AppError(
        "INVALID_QUERY",
        `Unknown query parameter: ${key}`,
        400,
      );
    }
    if (typeof value !== "string") {
      throw new AppError(
        "INVALID_QUERY",
        `${key} must be provided once as a string`,
        400,
      );
    }
  }

  return values;
};

export const parsePositiveIntegerQueryParam = (
  values: Record<string, unknown>,
  key: string,
  fallback?: number,
  maximum?: number,
): number => {
  const raw = values[key];
  if (raw === undefined && fallback !== undefined) return fallback;
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) {
    throw new AppError(
      "INVALID_QUERY",
      `${key} must be a positive integer`,
      400,
    );
  }

  const parsed = Number(raw);
  if (
    !Number.isSafeInteger(parsed) ||
    parsed <= 0 ||
    (maximum !== undefined && parsed > maximum)
  ) {
    const message =
      maximum === undefined
        ? `${key} must be a positive integer`
        : `${key} must be between 1 and ${maximum}`;
    throw new AppError("INVALID_QUERY", message, 400);
  }
  return parsed;
};

export const parseBooleanQueryParam = (
  values: Record<string, unknown>,
  key: string,
): boolean | undefined => {
  const raw = values[key];
  if (raw === undefined) return undefined;
  if (raw !== "true" && raw !== "false") {
    throw new AppError("INVALID_QUERY", `${key} must be true or false`, 400);
  }
  return raw === "true";
};

export const validatePaginationOffset = (page: number, limit: number): void => {
  if (!Number.isSafeInteger((page - 1) * limit)) {
    throw new AppError(
      "INVALID_QUERY",
      "page and limit produce an invalid offset",
      400,
    );
  }
};
