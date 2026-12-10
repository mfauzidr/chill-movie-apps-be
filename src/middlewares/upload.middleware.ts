import multer, { Field, MulterError, memoryStorage, Options } from "multer";
import { RequestHandler } from "express";
import { AppError } from "../shared/helper/appError";

interface MultipartNormalizationOptions {
  booleanFields?: string[];
  numberFields?: string[];
  jsonArrayFields?: string[];
}

interface UploadMiddlewareOptions {
  limits?: Partial<NonNullable<Options["limits"]>>;
  normalizeMultipart?: MultipartNormalizationOptions;
}

const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp"];

const mimeByImageSignature = (buffer: Buffer): string | undefined => {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }

  const pngSignature = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  if (buffer.subarray(0, pngSignature.length).equals(pngSignature)) {
    return "image/png";
  }

  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
};

const uploadedFiles = (req: Parameters<RequestHandler>[0]) => {
  const files: Express.Multer.File[] = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) files.push(...req.files);
  if (req.files && !Array.isArray(req.files)) {
    files.push(...Object.values(req.files).flat());
  }
  return files;
};

const createMulter = (options: UploadMiddlewareOptions) =>
  multer({
    storage: memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, ...options.limits },
    fileFilter: (_req, file, callback) => {
      if (!allowedMimeTypes.includes(file.mimetype)) {
        return callback(
          new AppError("INVALID_FILE_TYPE", "Invalid file type.", 400),
        );
      }
      callback(null, true);
    },
  });

const normalizeMultipartBody = (
  req: Parameters<RequestHandler>[0],
  options: MultipartNormalizationOptions,
) => {
  if (!req.is("multipart/form-data")) return;

  const body = req.body as Record<string, unknown>;
  for (const field of options.booleanFields ?? []) {
    if (body[field] === undefined) continue;
    if (body[field] !== "true" && body[field] !== "false") {
      throw new AppError(
        `INVALID_${field.toUpperCase()}`,
        `${field} must be encoded as true or false in multipart requests`,
        400,
      );
    }
    body[field] = body[field] === "true";
  }

  const jsonFields = [
    ...(options.numberFields ?? []).map((field) => ({ field, kind: "number" })),
    ...(options.jsonArrayFields ?? []).map((field) => ({
      field,
      kind: "array",
    })),
  ];
  for (const { field, kind } of jsonFields) {
    if (body[field] === undefined) continue;
    const message = `${field} must use its JSON string encoding in multipart requests`;
    try {
      const parsed: unknown = JSON.parse(body[field] as string);
      if (
        (kind === "number" && typeof parsed !== "number") ||
        (kind === "array" && !Array.isArray(parsed))
      ) {
        throw new Error("Invalid multipart field");
      }
      body[field] = parsed;
    } catch {
      throw new AppError(`INVALID_${field.toUpperCase()}`, message, 400);
    }
  }
};

const validateUploadsAndNormalize = async (
  req: Parameters<RequestHandler>[0],
  options: UploadMiddlewareOptions,
) => {
  const files = uploadedFiles(req);
  for (const file of files) {
    if (mimeByImageSignature(file.buffer) !== file.mimetype) {
      throw new AppError("INVALID_FILE_TYPE", "Invalid file type.", 400);
    }
  }

  if (options.normalizeMultipart) {
    normalizeMultipartBody(req, options.normalizeMultipart);
  }
};

const withUploadOptions =
  (
    middleware: RequestHandler,
    options: UploadMiddlewareOptions,
  ): RequestHandler =>
  (req, res, next) => {
    middleware(req, res, (error?: unknown) => {
      if (error) {
        if (error instanceof MulterError) {
          const message =
            error.code === "LIMIT_FILE_SIZE"
              ? "File too large. Max 5MB."
              : "Unexpected file field or too many files for an image field.";
          return next(new AppError("INVALID_UPLOAD", message, 400));
        }
        return next(error);
      }

      void validateUploadsAndNormalize(req, options).then(
        () => next(),
        (uploadError) => next(uploadError),
      );
    });
  };

export const singleUploader = (
  fieldName: string,
  options: UploadMiddlewareOptions,
): RequestHandler =>
  withUploadOptions(createMulter(options).single(fieldName), options);

export const multiFieldUploader = (
  fields: Field[],
  options: UploadMiddlewareOptions,
): RequestHandler =>
  withUploadOptions(createMulter(options).fields(fields), options);

export const userImageUploader = singleUploader("image", {
  limits: { files: 1 },
});

export const contentImageUploader = multiFieldUploader(
  [
    { name: "poster", maxCount: 1 },
    { name: "banner", maxCount: 1 },
  ],
  {
    limits: { files: 2 },
    normalizeMultipart: {
      booleanFields: ["is_premium", "is_active"],
      numberFields: ["duration"],
      jsonArrayFields: ["genre_ids", "cast_ids", "producer_ids"],
    },
  },
);
