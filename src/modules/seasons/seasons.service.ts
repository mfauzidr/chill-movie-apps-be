import { AppError } from "../../shared/helper/appError";
import {
  codePointLength,
  parsePositiveIntegerId,
} from "../../shared/helper/textValidation";
import * as repository from "./seasons.repository";
import { ISeasonBody } from "./seasons.model";

const validateName = (value: unknown): ISeasonBody => {
  if (typeof value !== "string" || !value.trim())
    throw new AppError("INVALID_NAME", "name must be a non-empty string", 400);
  const name = value.trim();
  if (codePointLength(name) > 100)
    throw new AppError(
      "INVALID_NAME",
      "name must be at most 100 characters",
      400,
    );
  return { name };
};

const validateBody = (body: unknown): ISeasonBody => {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new AppError(
      "INVALID_BODY",
      "Request body must be a valid object",
      400,
    );
  const data = body as Record<string, unknown>;
  if (Object.keys(data).some((key) => key !== "name"))
    throw new AppError("INVALID_FIELD", "Only name is allowed", 400);
  return validateName(data.name);
};

export const findAllByContent = async (uuid: string) => {
  if (!uuid) throw new AppError("NO_ID", "Content UUID must be provided", 400);
  const rows = await repository.findAllByContent(uuid);
  if (!(await repository.contentIsSeries(uuid)))
    throw new AppError("NOT_FOUND", "Series Content Not Found", 404);
  return rows;
};

export const findById = (rawId: string) =>
  repository.findById(parsePositiveIntegerId(rawId, "season"));

export const insert = (uuid: string, body: unknown) =>
  repository.insert(uuid, validateBody(body));

export const update = (rawId: string, body: unknown) =>
  repository.update(
    parsePositiveIntegerId(rawId, "season"),
    validateBody(body),
  );
  
export const deleteById = (rawId: string) =>
  repository.deleteById(parsePositiveIntegerId(rawId, "season"));
