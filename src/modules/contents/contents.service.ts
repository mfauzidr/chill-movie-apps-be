import { AppError } from "../../shared/helper/appError";
import { codePointLength } from "../../shared/helper/textValidation";
import {
  ContentSortField,
  IContentCreateBody,
  IContentListOptions,
  IContentUpdateBody,
} from "./contents.model";
import * as contentsRepository from "./contents.repository";
import { cloudinaryUploader } from "../../shared/helper/cloudinary";

type ContentUploadFiles = Partial<
  Record<"poster" | "banner", Express.Multer.File[]>
>;

const createFields = [
  "title",
  "release_date",
  "synopsis",
  "age_rating",
  "poster",
  "banner",
  "content_type",
  "is_premium",
  "is_active",
  "genre_ids",
  "cast_ids",
  "producer_ids",
  "duration",
];

const updateFields = [
  "title",
  "release_date",
  "synopsis",
  "age_rating",
  "poster",
  "banner",
  "content_type",
  "is_premium",
];

const validateObjectBody = (data: unknown): Record<string, unknown> => {
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new AppError(
      "INVALID_BODY",
      "Request body must be a valid object",
      400,
    );
  }
  return data as Record<string, unknown>;
};

const validateAllowedFields = (
  data: Record<string, unknown>,
  allowedFields: string[],
) => {
  const invalidFields = Object.keys(data).filter(
    (field) => !allowedFields.includes(field),
  );
  if (invalidFields.length > 0) {
    throw new AppError(
      "INVALID_FIELD",
      `Invalid fields: ${invalidFields.join(", ")}`,
      400,
    );
  }
};

const validateString = (
  value: unknown,
  field: string,
  maxLength?: number,
): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(
      `INVALID_${field.toUpperCase()}`,
      `${field} must be a non-empty string`,
      400,
    );
  }

  const normalized = value.trim();
  if (maxLength !== undefined && codePointLength(normalized) > maxLength) {
    throw new AppError(
      `INVALID_${field.toUpperCase()}`,
      `${field} must be at most ${maxLength} characters`,
      400,
    );
  }
  return normalized;
};

const validateReleaseDate = (value: unknown): string => {
  const releaseDate = validateString(value, "release_date");
  const parsed = new Date(`${releaseDate}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(releaseDate) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== releaseDate
  ) {
    throw new AppError(
      "INVALID_RELEASE_DATE",
      "release_date must be a valid date in YYYY-MM-DD format",
      400,
    );
  }
  return releaseDate;
};

const validateContentType = (value: unknown): "movie" | "series" => {
  if (value !== "movie" && value !== "series") {
    throw new AppError(
      "INVALID_CONTENT_TYPE",
      "content_type must be movie or series",
      400,
    );
  }
  return value;
};

const validateBoolean = (value: unknown, field: string): boolean => {
  if (typeof value !== "boolean") {
    throw new AppError(
      `INVALID_${field.toUpperCase()}`,
      `${field} must be a boolean`,
      400,
    );
  }
  return value;
};

const validateIds = (value: unknown, field: string): number[] => {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new AppError(
      `INVALID_${field.toUpperCase()}`,
      `${field} must be an array`,
      400,
    );
  }

  const ids = value as unknown[];
  if (!ids.every((id) => Number.isInteger(id) && Number(id) > 0)) {
    throw new AppError(
      `INVALID_${field.toUpperCase()}`,
      `${field} must contain positive integer IDs`,
      400,
    );
  }

  const numericIds = ids as number[];
  if (new Set(numericIds).size !== numericIds.length) {
    throw new AppError(
      `DUPLICATE_${field.toUpperCase()}`,
      `${field} must not contain duplicate IDs`,
      400,
    );
  }
  return numericIds;
};

const validateRequiredContentFields = (
  data: Record<string, unknown>,
  required: boolean,
  uploadedImageFields: Set<string> = new Set(),
) => {
  const result: Partial<IContentCreateBody> = {};
  const stringFields = [
    ["title", 255],
    ["synopsis", undefined],
    ["age_rating", 10],
    ["poster", undefined],
    ["banner", undefined],
  ] as const;

  for (const [field, maxLength] of stringFields) {
    const value = data[field];
    if (uploadedImageFields.has(field)) continue;
    if (required || value !== undefined) {
      result[field] = validateString(value, field, maxLength);
    }
  }

  if (required || data.release_date !== undefined) {
    result.release_date = validateReleaseDate(data.release_date);
  }
  if (required || data.content_type !== undefined) {
    result.content_type = validateContentType(data.content_type);
  }
  if (data.is_premium !== undefined) {
    result.is_premium = validateBoolean(data.is_premium, "is_premium");
  }

  return result;
};

const validateExistingIds = async (
  table: "genres" | "casts" | "producers",
  ids: number[],
  field: string,
) => {
  if (ids.length === 0) return;
  const existingIds = await contentsRepository.findExistingIds(table, ids);
  const existingSet = new Set(existingIds);
  const missingIds = ids.filter((id) => !existingSet.has(id));
  if (missingIds.length > 0) {
    throw new AppError(
      `INVALID_${field.toUpperCase()}`,
      `Unknown ${field}: ${missingIds.join(", ")}`,
      400,
    );
  }
};

const contentListFields = new Set([
  "content_type",
  "genre",
  "cast_id",
  "producer_id",
  "is_premium",
  "search",
  "sort_by",
  "sort_order",
  "page",
  "limit",
]);
const contentSortFields = new Set<ContentSortField>([
  "title",
  "release_date",
  "created_at",
]);

const parseListQuery = (query: unknown): IContentListOptions => {
  if (query === null || typeof query !== "object" || Array.isArray(query)) {
    throw new AppError("INVALID_QUERY", "Invalid query parameters", 400);
  }

  const values = query as Record<string, unknown>;
  for (const [key, value] of Object.entries(values)) {
    if (!contentListFields.has(key)) {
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

  const parsePositiveInteger = (
    key: string,
    fallback?: number,
    maximum?: number,
  ) => {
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

  const parseBoolean = (key: string): boolean | undefined => {
    const raw = values[key];
    if (raw === undefined) return undefined;
    if (raw !== "true" && raw !== "false") {
      throw new AppError("INVALID_QUERY", `${key} must be true or false`, 400);
    }
    return raw === "true";
  };

  let contentType: "movie" | "series" | undefined;
  if (values.content_type !== undefined) {
    if (values.content_type !== "movie" && values.content_type !== "series") {
      throw new AppError(
        "INVALID_QUERY",
        "content_type must be movie or series",
        400,
      );
    }
    contentType = values.content_type;
  }

  const search = values.search;
  if (
    search !== undefined &&
    (typeof search !== "string" ||
      !search.trim() ||
      codePointLength(search.trim()) > 255)
  ) {
    throw new AppError(
      "INVALID_QUERY",
      "search must be non-empty and at most 255 characters",
      400,
    );
  }

  const genre = values.genre;
  if (
    genre !== undefined &&
    (typeof genre !== "string" ||
      !genre.trim() ||
      codePointLength(genre.trim()) > 100)
  ) {
    throw new AppError(
      "INVALID_QUERY",
      "genre must be non-empty and at most 100 characters",
      400,
    );
  }

  let sortBy: ContentSortField | undefined;
  if (values.sort_by !== undefined) {
    if (!contentSortFields.has(values.sort_by as ContentSortField)) {
      throw new AppError(
        "INVALID_QUERY",
        "sort_by must be title, release_date, or created_at",
        400,
      );
    }
    sortBy = values.sort_by as ContentSortField;
  }

  let sortOrder: "asc" | "desc" = "asc";
  if (values.sort_order !== undefined) {
    if (
      !sortBy ||
      (values.sort_order !== "asc" && values.sort_order !== "desc")
    ) {
      throw new AppError(
        "INVALID_QUERY",
        "sort_order requires sort_by and must be asc or desc",
        400,
      );
    }
    sortOrder = values.sort_order;
  }

  const castId =
    values.cast_id === undefined ? undefined : parsePositiveInteger("cast_id");
  const producerId =
    values.producer_id === undefined
      ? undefined
      : parsePositiveInteger("producer_id");
  const isPremium = parseBoolean("is_premium");
  const page = parsePositiveInteger("page", 1);
  const limit = parsePositiveInteger("limit", 20, 100);
  if (!Number.isSafeInteger((page - 1) * limit)) {
    throw new AppError(
      "INVALID_QUERY",
      "page and limit produce an invalid offset",
      400,
    );
  }

  return {
    ...(contentType !== undefined ? { content_type: contentType } : {}),
    ...(typeof genre === "string" ? { genre: genre.trim() } : {}),
    ...(castId !== undefined ? { cast_id: castId } : {}),
    ...(producerId !== undefined ? { producer_id: producerId } : {}),
    ...(isPremium !== undefined ? { is_premium: isPremium } : {}),
    ...(typeof search === "string" ? { search: search.trim() } : {}),
    ...(sortBy !== undefined ? { sort_by: sortBy } : {}),
    sort_order: sortOrder,
    page,
    limit,
  };
};

export const findAll = async (query: unknown) =>
  contentsRepository.findAll(parseListQuery(query));

export const findByUuid = async (uuid: string) =>
  contentsRepository.findByUuid(uuid);

export const insert = async (
  body: IContentCreateBody,
  files?: ContentUploadFiles,
) => {
  const data = validateObjectBody(body);
  validateAllowedFields(data, createFields);

  const uploadedImageFields = new Set<string>();
  if (files?.poster?.[0]) uploadedImageFields.add("poster");
  if (files?.banner?.[0]) uploadedImageFields.add("banner");
  const content = validateRequiredContentFields(
    data,
    true,
    uploadedImageFields,
  ) as IContentCreateBody;
  if (content.content_type === "movie") {
    if (!Number.isInteger(data.duration) || Number(data.duration) <= 0) {
      throw new AppError(
        "INVALID_DURATION",
        "duration must be a positive integer for movies",
        400,
      );
    }
    content.duration = Number(data.duration);
  } else if (data.duration !== undefined) {
    throw new AppError(
      "INVALID_FIELD",
      "duration is only valid for movies",
      400,
    );
  }
  const genreIds = validateIds(data.genre_ids, "genre_ids");
  const castIds = validateIds(data.cast_ids, "cast_ids");
  const producerIds = validateIds(data.producer_ids, "producer_ids");

  await Promise.all([
    validateExistingIds("genres", genreIds, "genre_ids"),
    validateExistingIds("casts", castIds, "cast_ids"),
    validateExistingIds("producers", producerIds, "producer_ids"),
  ]);

  if (files?.poster?.[0]) {
    let posterUrl: string;
    try {
      posterUrl = await cloudinaryUploader(files.poster[0], "contents/posters");
    } catch {
      throw new AppError("UPLOAD_FAILED", "Failed to upload image", 502);
    }
    content.poster = posterUrl;
  }
  if (files?.banner?.[0]) {
    let bannerUrl: string;
    try {
      bannerUrl = await cloudinaryUploader(files.banner[0], "contents/banners");
    } catch {
      throw new AppError("UPLOAD_FAILED", "Failed to upload image", 502);
    }
    content.banner = bannerUrl;
  }

  return contentsRepository.insertWithRelations({
    ...content,
    genre_ids: genreIds,
    cast_ids: castIds,
    producer_ids: producerIds,
  });
};

export const update = async (
  uuid: string,
  body: IContentUpdateBody,
  files?: ContentUploadFiles,
) => {
  const data = validateObjectBody(body);
  validateAllowedFields(data, updateFields);
  const uploadedImageFields = new Set<string>();
  if (files?.poster?.[0]) uploadedImageFields.add("poster");
  if (files?.banner?.[0]) uploadedImageFields.add("banner");
  if (Object.keys(data).length === 0 && uploadedImageFields.size === 0) {
    throw new AppError("MISSING_FIELD", "No fields to update", 400);
  }

  const validated = validateRequiredContentFields(
    data,
    false,
    uploadedImageFields,
  ) as IContentUpdateBody;

  if (files?.poster?.[0]) {
    let posterUrl: string;
    try {
      posterUrl = await cloudinaryUploader(files.poster[0], "contents/posters");
    } catch {
      throw new AppError("UPLOAD_FAILED", "Failed to upload image", 502);
    }
    validated.poster = posterUrl;
  }
  if (files?.banner?.[0]) {
    let bannerUrl: string;
    try {
      bannerUrl = await cloudinaryUploader(files.banner[0], "contents/banners");
    } catch {
      throw new AppError("UPLOAD_FAILED", "Failed to upload image", 502);
    }
    validated.banner = bannerUrl;
  }
  return contentsRepository.update(uuid, validated);
};

export const setActive = async (uuid: string, isActive: boolean) =>
  contentsRepository.setActive(uuid, isActive);
