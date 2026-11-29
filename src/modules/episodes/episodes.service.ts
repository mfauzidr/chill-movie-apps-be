import { AppError } from "../../shared/helper/appError";
import {
  codePointLength,
  parsePositiveIntegerId,
} from "../../shared/helper/textValidation";
import * as repository from "./episodes.repository";
import { IEpisodeBody } from "./episodes.model";

const validateBody = (body: unknown, required = true): IEpisodeBody => {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new AppError(
      "INVALID_BODY",
      "Request body must be a valid object",
      400,
    );
  const data = body as Record<string, unknown>;
  if (
    Object.keys(data).some(
      (key) => !["title", "episode_number", "duration"].includes(key),
    )
  )
    throw new AppError("INVALID_FIELD", "Invalid episode fields", 400);
  let title: string | null | undefined;
  if (data.title !== undefined) {
    if (
      data.title !== null &&
      (typeof data.title !== "string" || codePointLength(data.title) > 255)
    )
      throw new AppError(
        "INVALID_TITLE",
        "title must be a string of at most 255 characters or null",
        400,
      );
    title = data.title as string | null;
  }
  if (required || data.episode_number !== undefined) {
    if (
      !Number.isInteger(data.episode_number) ||
      Number(data.episode_number) <= 0
    )
      throw new AppError(
        "INVALID_EPISODE_NUMBER",
        "episode_number must be a positive integer",
        400,
      );
  }
  if (required || data.duration !== undefined) {
    if (!Number.isInteger(data.duration) || Number(data.duration) <= 0)
      throw new AppError(
        "INVALID_DURATION",
        "duration must be a positive integer",
        400,
      );
  }
  if (!required && Object.keys(data).length === 0)
    throw new AppError("MISSING_FIELD", "No fields to update", 400);
  const result: IEpisodeBody = {};
  if (title !== undefined) result.title = title;
  if (data.episode_number !== undefined)
    result.episode_number = Number(data.episode_number);
  if (data.duration !== undefined) result.duration = Number(data.duration);
  return result;
};
export const findAllBySeason = async (rawId: string) => {
  const id = parsePositiveIntegerId(rawId, "season");
  const rows = await repository.findAllBySeason(id);
  if (!(await repository.seasonExists(id)))
    throw new AppError("NOT_FOUND", "Season Not Found", 404);
  return rows;
};
export const findById = (rawId: string) =>
  repository.findById(parsePositiveIntegerId(rawId, "episode"));
export const insert = (rawId: string, body: unknown) =>
  repository.insert(
    parsePositiveIntegerId(rawId, "season"),
    validateBody(body),
  );
export const update = (rawId: string, body: unknown) =>
  repository.update(
    parsePositiveIntegerId(rawId, "episode"),
    validateBody(body, false),
  );
export const deleteById = (rawId: string) =>
  repository.deleteById(parsePositiveIntegerId(rawId, "episode"));
