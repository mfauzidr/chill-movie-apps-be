import { AppError } from "../../shared/helper/appError";
import { IWatchHistory, IWatchHistoryBody } from "./watch-histories.model";
import * as watchHistoriesRepository from "./watch-histories.repository";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const validateUuid = (value: unknown, field: string): string => {
  if (typeof value !== "string" || !uuidPattern.test(value.trim())) {
    throw new AppError(
      `INVALID_${field.toUpperCase()}`,
      `${field} must be a valid UUID`,
      400,
    );
  }
  return value.trim();
};

const validateBody = (body: unknown): IWatchHistoryBody => {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError(
      "INVALID_BODY",
      "Request body must be a valid object",
      400,
    );
  }

  const data = body as Record<string, unknown>;
  const invalidFields = Object.keys(data).filter(
    (field) => !["episode_id", "progress_seconds"].includes(field),
  );
  if (invalidFields.length > 0) {
    throw new AppError(
      "INVALID_FIELD",
      `Invalid fields: ${invalidFields.join(", ")}`,
      400,
    );
  }
  if (
    !Number.isInteger(data.progress_seconds) ||
    Number(data.progress_seconds) < 0
  ) {
    throw new AppError(
      "INVALID_PROGRESS_SECONDS",
      "progress_seconds must be a nonnegative integer",
      400,
    );
  }

  let episode_id: number | null | undefined;
  if (data.episode_id !== undefined && data.episode_id !== null) {
    if (!Number.isInteger(data.episode_id) || Number(data.episode_id) <= 0) {
      throw new AppError(
        "INVALID_EPISODE_ID",
        "episode_id must be a positive integer or null",
        400,
      );
    }
    episode_id = Number(data.episode_id);
  } else if (data.episode_id === null) {
    episode_id = null;
  }

  return {
    ...(episode_id !== undefined ? { episode_id } : {}),
    progress_seconds: Number(data.progress_seconds),
  };
};

export const findByUserUuid = async (user_uuid: string) =>
  watchHistoriesRepository.findByUserUuid(validateUuid(user_uuid, "user_uuid"));

export const findByUserAndContent = async (
  user_uuid: string,
  content_uuid: string,
) =>
  watchHistoriesRepository.findByUserAndContent(
    validateUuid(user_uuid, "user_uuid"),
    validateUuid(content_uuid, "content_uuid"),
  );

export const upsert = async (
  user_uuid: string,
  content_uuid: string,
  body: unknown,
): Promise<IWatchHistory[]> =>
  watchHistoriesRepository.upsert(
    validateUuid(user_uuid, "user_uuid"),
    validateUuid(content_uuid, "content_uuid"),
    validateBody(body),
  );

export const deleteByUserAndContent = async (
  user_uuid: string,
  content_uuid: string,
) => {
  const affectedRows = await watchHistoriesRepository.deleteByUserAndContent(
    validateUuid(user_uuid, "user_uuid"),
    validateUuid(content_uuid, "content_uuid"),
  );
  if (affectedRows === 0) {
    throw new AppError("NOT_FOUND", "Watch History Not Found", 404);
  }
};
