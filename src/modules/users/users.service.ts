import { AppError } from "../../shared/helper/appError";
import { IUserBody, IUserListOptions, UserSortField } from "./users.model";
import * as usersRepository from "./users.repository";
import bcrypt from "bcrypt";
import { codePointLength } from "../../shared/helper/textValidation";
import db from "../../shared/config/knex";
import * as emailVerificationService from "../email-verification/email-verification.service";
import * as emailVerificationRepository from "../email-verification/email-verification.repository";
import { cloudinaryUploader } from "../../shared/helper/cloudinary";
import {
  parseBooleanQueryParam,
  parsePositiveIntegerQueryParam,
  parseQueryObject,
  validatePaginationOffset,
} from "../../shared/helper/queryParsing";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedUserFields: (keyof IUserBody)[] = [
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

const validateUsernameLength = (username: string, message: string): void => {
  if (codePointLength(username) < 6 || codePointLength(username) > 50) {
    throw new AppError("INVALID_USERNAME", message, 400);
  }
};

const requireEmail = (value: unknown): string => {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(
      "INVALID_EMAIL",
      "Email must be a non-empty string",
      400,
    );
  }
  return value;
};

const normalizeEmail = (value: string): string => {
  const email = value.trim();
  if (!emailRegex.test(email) || codePointLength(email) > 255) {
    throw new AppError("INVALID_EMAIL", "Invalid email format", 400);
  }
  return email;
};

const validatePassword = (value: unknown): string => {
  if (
    typeof value !== "string" ||
    codePointLength(value) < 8 ||
    codePointLength(value) > 50 ||
    /\s/u.test(value)
  ) {
    throw new AppError(
      "INVALID_PASSWORD",
      "Password must be between 8 and 50 characters and contain no whitespace",
      400,
    );
  }
  return value;
};

const validateRole = (role: unknown): void => {
  if (role !== undefined && role !== "admin" && role !== "user") {
    throw new AppError("INVALID_ROLE", "Role must be admin or user", 400);
  }
};

const validateEmailIsUnique = async (
  email: string,
  excludedUuid?: string,
): Promise<void> => {
  const existingUser = await usersRepository.findExistingEmail(
    email,
    excludedUuid,
  );
  if (existingUser.length > 0) {
    throw new AppError("EMAIL_ALREADY_EXISTS", "Email already registered", 409);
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
  const values = parseQueryObject(query, userListFields);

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

  const isActive = parseBooleanQueryParam(values, "is_active");
  const isVerified = parseBooleanQueryParam(values, "is_verified");
  const page = parsePositiveIntegerQueryParam(values, "page", 1);
  const limit = parsePositiveIntegerQueryParam(values, "limit", 20, 100);
  validatePaginationOffset(page, limit);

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
    (field) => !allowedUserFields.includes(field as keyof IUserBody),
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

  const usernameLengthError =
    "Username must be between 6 and 50 characters and contain no whitespace";
  validateUsernameLength(normalizedUsername, usernameLengthError);
  if (/\s/u.test(username)) {
    throw new AppError("INVALID_USERNAME", usernameLengthError, 400);
  }

  const emailValue = requireEmail(email);
  const normalizedPassword = validatePassword(password);

  if (username === normalizedPassword) {
    throw new AppError(
      "INVALID_PASSWORD",
      "Password must not match username",
      400,
    );
  }

  const normalizedEmail = normalizeEmail(emailValue);
  validateRole(data.role);

  // 4. Duplicate email validation
  await validateEmailIsUnique(normalizedEmail);

  // 5. Password hashing
  const hashedPassword = await bcrypt.hash(normalizedPassword, 10);

  // 6. Prepare data
  const userData = {
    ...data,
    username: username.trim(),
    email: normalizedEmail,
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
        normalizedEmail,
        trx,
      );

    return { user, verification };
  });

  await emailVerificationService.sendVerificationEmail(result.verification);
  return [result.user];
};

const updateEmailAndVerification = async (
  uuid: string,
  updateData: Partial<IUserBody>,
) => {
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

export const update = async (
  uuid: string,
  data: Partial<IUserBody>,
  requesterRole: string,
  file?: Express.Multer.File,
) => {
  validateBodyObject(data);

  const invalidFields = Object.keys(data).filter(
    (field) => !allowedUserFields.includes(field as keyof IUserBody),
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
    validateUsernameLength(
      updateData.username,
      "Username must be between 6 and 50 characters",
    );
  }

  if (updateData.email !== undefined && updateData.email !== null) {
    const normalizedEmail = normalizeEmail(requireEmail(updateData.email));
    await validateEmailIsUnique(normalizedEmail, uuid);
    updateData.email = normalizedEmail;
  }

  validateRole(updateData.role);

  if (updateData.password !== undefined) {
    const password = validatePassword(updateData.password);

    const [existingUser] =
      updateData.username === undefined
        ? await usersRepository.findByUuid(uuid)
        : [];
    const usernameForPassword = updateData.username ?? existingUser?.username;
    if (usernameForPassword === password) {
      throw new AppError(
        "INVALID_PASSWORD",
        "Password must not match username",
        400,
      );
    }

    updateData.password = await bcrypt.hash(password, 10);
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

  return updateEmailAndVerification(uuid, updateData);
};

export const deleteUser = async (uuid: string) => {
  const affectedRows = await usersRepository.deleteUser(uuid);
  if (affectedRows === 0) {
    throw new AppError("NOT_FOUND", "User not found", 404);
  }
};
