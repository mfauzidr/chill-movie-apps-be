import { AppError } from "../../shared/helper/appError";
import { IUserBody, IUserListOptions, UserSortField } from "./users.model";
import * as usersRepository from "./users.repository";
import bcrypt from "bcrypt";
import { codePointLength } from "../../shared/helper/textValidation";
import db from "../../shared/config/knex";
import * as emailVerificationService from "../email-verification/email-verification.service";
import * as emailVerificationRepository from "../email-verification/email-verification.repository";
import { cloudinaryUploader } from "../../shared/helper/cloudinary";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedCreateFields: (keyof IUserBody)[] = [
  "username",
  "email",
  "password",
  "role",
  "image",
  "is_active",
];
const allowedUpdateFields: (keyof IUserBody)[] = [
  "username",
  "email",
  "password",
  "role",
  "image",
  "is_active",
];

const validateBodyObject = (data: unknown): void => {
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new AppError(
      "INVALID_BODY",
      "Request body must be a valid object",
      400,
    );
  }
};

const userListFields = new Set([
  "role",
  "is_active",
  "is_verified",
  "search",
  "sort_by",
  "sort_order",
  "page",
  "limit",
]);
const userSortFields = new Set<UserSortField>(["username", "created_at"]);

const parseListQuery = (query: unknown): IUserListOptions => {
  if (query === null || typeof query !== "object" || Array.isArray(query)) {
    throw new AppError("INVALID_QUERY", "Invalid query parameters", 400);
  }

  const values = query as Record<string, unknown>;
  for (const [key, value] of Object.entries(values)) {
    if (!userListFields.has(key)) {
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

  let role: "admin" | "user" | undefined;
  if (values.role !== undefined) {
    if (values.role !== "admin" && values.role !== "user") {
      throw new AppError("INVALID_QUERY", "role must be admin or user", 400);
    }
    role = values.role;
  }

  const search = values.search;
  if (
    search !== undefined &&
    (typeof search !== "string" ||
      codePointLength(search.trim()) < 3 ||
      codePointLength(search.trim()) > 50)
  ) {
    throw new AppError(
      "INVALID_QUERY",
      "search must be between 3 and 50 characters after trimming",
      400,
    );
  }

  let sortBy: UserSortField | undefined;
  if (values.sort_by !== undefined) {
    if (!userSortFields.has(values.sort_by as UserSortField)) {
      throw new AppError(
        "INVALID_QUERY",
        "sort_by must be username or created_at",
        400,
      );
    }
    sortBy = values.sort_by as UserSortField;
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

  const isActive = parseBoolean("is_active");
  const isVerified = parseBoolean("is_verified");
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
    ...(role !== undefined ? { role } : {}),
    ...(isActive !== undefined ? { is_active: isActive } : {}),
    ...(isVerified !== undefined ? { is_verified: isVerified } : {}),
    ...(typeof search === "string" ? { search: search.trim() } : {}),
    ...(sortBy !== undefined ? { sort_by: sortBy } : {}),
    sort_order: sortOrder,
    page,
    limit,
  };
};

export const findAll = async (query: unknown) =>
  usersRepository.findAll(parseListQuery(query));

export const findByUuid = async (uuid: string) => {
  return await usersRepository.findByUuid(uuid);
};

export const insert = async (data: IUserBody, file?: Express.Multer.File) => {
  validateBodyObject(data);

  const invalidFields = Object.keys(data).filter(
    (field) => !allowedCreateFields.includes(field as keyof IUserBody),
  );

  if (invalidFields.length > 0) {
    throw new AppError(
      "INVALID_FIELD",
      `Invalid fields: ${invalidFields.join(", ")}`,
      400,
    );
  }

  const { username, email, password } = data;

  // 2. Required field validation

  if (typeof username !== "string") {
    throw new AppError(
      "INVALID_USERNAME",
      "Username must be between 6 and 50 characters",
      400,
    );
  }
  const normalizedUsername = username.trim();

  if (
    codePointLength(normalizedUsername) < 6 ||
    codePointLength(normalizedUsername) > 50 ||
    /\s/u.test(username)
  ) {
    throw new AppError(
      "INVALID_USERNAME",
      "Username must be between 6 and 50 characters and contain no whitespace",
      400,
    );
  }

  if (typeof email !== "string" || !email.trim()) {
    throw new AppError(
      "INVALID_EMAIL",
      "Email must be a non-empty string",
      400,
    );
  }

  if (typeof password !== "string") {
    throw new AppError(
      "INVALID_PASSWORD",
      "Password must be between 8 and 50 characters and contain no whitespace",
      400,
    );
  }

  if (
    codePointLength(password) < 8 ||
    codePointLength(password) > 50 ||
    /\s/u.test(password)
  ) {
    throw new AppError(
      "INVALID_PASSWORD",
      "Password must be between 8 and 50 characters and contain no whitespace",
      400,
    );
  }

  if (username === password) {
    throw new AppError(
      "INVALID_PASSWORD",
      "Password must not match username",
      400,
    );
  }

  // 3. Email format validation
  if (!emailRegex.test(email.trim())) {
    throw new AppError("INVALID_EMAIL", "Invalid email format", 400);
  }
  if (codePointLength(email.trim()) > 255) {
    throw new AppError("INVALID_EMAIL", "Invalid email format", 400);
  }

  if (
    data.role !== undefined &&
    data.role !== "admin" &&
    data.role !== "user"
  ) {
    throw new AppError("INVALID_ROLE", "Role must be admin or user", 400);
  }

  // 4. Duplicate email validation
  const existingUser = await usersRepository.findExistingEmail(email.trim());

  if (existingUser.length > 0) {
    throw new AppError("EMAIL_ALREADY_EXISTS", "Email already registered", 409);
  }

  // 5. Password hashing
  const hashedPassword = await bcrypt.hash(password, 10);

  // 6. Prepare data
  const userData = {
    ...data,
    username: username.trim(),
    email: email.trim(),
    password: hashedPassword,
  };

  if (file) {
    let imageUrl: string;
    try {
      imageUrl = await cloudinaryUploader(file, "users");
    } catch {
      throw new AppError("UPLOAD_FAILED", "Failed to upload image", 502);
    }
    userData.image = imageUrl;
  }

  const result = await db.transaction(async (trx) => {
    const [user] = await usersRepository.insert(userData, trx);
    if (!user) {
      throw new Error("Created user could not be retrieved");
    }

    const verification =
      await emailVerificationService.createVerificationRecord(
        user.uuid,
        email.trim(),
        trx,
      );

    return { user, verification };
  });

  await emailVerificationService.sendVerificationEmail(result.verification);
  return [result.user];
};

export const update = async (
  uuid: string,
  data: Partial<IUserBody>,
  requesterRole: string,
  file?: Express.Multer.File,
) => {
  validateBodyObject(data);

  const invalidFields = Object.keys(data).filter(
    (field) => !allowedUpdateFields.includes(field as keyof IUserBody),
  );

  if (invalidFields.length > 0) {
    throw new AppError(
      "INVALID_FIELD",
      `Invalid fields: ${invalidFields.join(", ")}`,
      400,
    );
  }

  if (Object.keys(data).length === 0 && !file) {
    throw new AppError("MISSING_FIELD", "No fields to update", 400);
  }

  if (requesterRole !== "admin" && data.role !== undefined) {
    throw new AppError("FORBIDDEN", "Only admins can change user roles", 403);
  }

  const updateData: Partial<IUserBody> = { ...data };

  if (updateData.username !== undefined) {
    if (
      typeof updateData.username !== "string" ||
      !updateData.username.trim() ||
      /\s/u.test(updateData.username)
    ) {
      throw new AppError(
        "INVALID_USERNAME",
        "Username must be a non-empty string and contain no whitespace",
        400,
      );
    }

    updateData.username = updateData.username.trim();
    if (
      codePointLength(updateData.username) < 6 ||
      codePointLength(updateData.username) > 50
    ) {
      throw new AppError(
        "INVALID_USERNAME",
        "Username must be between 6 and 50 characters",
        400,
      );
    }
  }

  if (updateData.email !== undefined && updateData.email !== null) {
    if (typeof updateData.email !== "string" || !updateData.email.trim()) {
      throw new AppError(
        "INVALID_EMAIL",
        "Email must be a non-empty string",
        400,
      );
    }

    const normalizedEmail = updateData.email.trim();
    if (
      !emailRegex.test(normalizedEmail) ||
      codePointLength(normalizedEmail) > 255
    ) {
      throw new AppError("INVALID_EMAIL", "Invalid email format", 400);
    }

    const existingUser = await usersRepository.findExistingEmail(
      normalizedEmail,
      uuid,
    );
    if (existingUser.length > 0) {
      throw new AppError(
        "EMAIL_ALREADY_EXISTS",
        "Email already registered",
        409,
      );
    }
    updateData.email = normalizedEmail;
  }

  if (
    updateData.role !== undefined &&
    updateData.role !== "admin" &&
    updateData.role !== "user"
  ) {
    throw new AppError("INVALID_ROLE", "Role must be admin or user", 400);
  }

  if (updateData.password !== undefined) {
    if (
      typeof updateData.password !== "string" ||
      codePointLength(updateData.password) < 8 ||
      codePointLength(updateData.password) > 50 ||
      /\s/u.test(updateData.password)
    ) {
      throw new AppError(
        "INVALID_PASSWORD",
        "Password must be between 8 and 50 characters and contain no whitespace",
        400,
      );
    }

    const [existingUser] =
      updateData.username === undefined
        ? await usersRepository.findByUuid(uuid)
        : [];
    const usernameForPassword = updateData.username ?? existingUser?.username;
    if (usernameForPassword === updateData.password) {
      throw new AppError(
        "INVALID_PASSWORD",
        "Password must not match username",
        400,
      );
    }

    updateData.password = await bcrypt.hash(updateData.password, 10);
  }

  if (file) {
    let imageUrl: string;
    try {
      imageUrl = await cloudinaryUploader(file, "users");
    } catch {
      throw new AppError("UPLOAD_FAILED", "Failed to upload image", 502);
    }
    updateData.image = imageUrl;
  }

  if (updateData.email === undefined) {
    return usersRepository.update(uuid, updateData);
  }

  const result = await db.transaction(async (trx) => {
    const [currentUser] = await usersRepository.findByUuid(uuid, trx, true);
    if (!currentUser) return { user: [], verification: undefined };

    const emailChanged = (currentUser.email ?? null) !== updateData.email;
    const user = await usersRepository.update(
      uuid,
      updateData,
      trx,
      emailChanged,
    );
    if (user.length === 0 || !emailChanged) {
      return { user, verification: undefined };
    }

    await emailVerificationRepository.deleteByUserUuid(uuid, trx);
    const verification =
      updateData.email === null
        ? undefined
        : await emailVerificationService.createVerificationRecord(
            uuid,
            updateData.email as string,
            trx,
          );

    return { user, verification };
  });

  if (result.verification) {
    await emailVerificationService.sendVerificationEmail(result.verification);
  }

  return result.user;
};

export const deleteUser = async (uuid: string) => {
  const affectedRows = await usersRepository.deleteUser(uuid);
  if (affectedRows === 0) {
    throw new AppError("NOT_FOUND", "User not found", 404);
  }
};
