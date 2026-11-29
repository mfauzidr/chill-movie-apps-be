import { AppError } from "../../shared/helper/appError";
import * as repository from "./movies.repository";
import { IMovieUpdateBody } from "./movies.model";

export const findAll = () => repository.findAll();
export const findByContentUuid = (uuid: string) =>
  repository.findByContentUuid(uuid);

export const update = (uuid: string, body: unknown) => {
  if (!uuid || typeof uuid !== "string")
    throw new AppError("NO_ID", "Content UUID must be provided", 400);
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new AppError(
      "INVALID_BODY",
      "Request body must be a valid object",
      400,
    );
  const data = body as Record<string, unknown>;
  if (Object.keys(data).some((key) => key !== "duration"))
    throw new AppError("INVALID_FIELD", "Only duration can be updated", 400);
  if (!Number.isInteger(data.duration) || Number(data.duration) <= 0)
    throw new AppError(
      "INVALID_DURATION",
      "duration must be a positive integer",
      400,
    );
  return repository.update(uuid, {
    duration: Number(data.duration),
  } as IMovieUpdateBody);
};
