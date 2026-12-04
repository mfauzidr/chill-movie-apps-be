import { AppError } from "../../shared/helper/appError";
import * as authRepository from "./auth.repository";
import bcrypt from "bcrypt";
import { codePointLength } from "../../shared/helper/textValidation";
import { IPayload } from "../../shared/models/payload.model";
import jwt from "jsonwebtoken";
import { jwtSignOptions } from "../../middlewares/auth.middleware";

export const register = async (username: string, password: string) => {
  if (
    typeof username !== "string" ||
    codePointLength(username) < 6 ||
    codePointLength(username) > 50 ||
    /\s/u.test(username)
  ) {
    throw new AppError(
      "INVALID_USERNAME",
      "Username must be between 6 and 50 characters and contain no whitespace",
      400,
    );
  }

  if (
    typeof password !== "string" ||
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

  const existingUser = await authRepository.findExsistingUsername(username);

  if (existingUser.length > 0) {
    throw new AppError(
      "USERNAME_ALREADY_EXISTS",
      "Username already registered",
      409,
    );
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  return await authRepository.register(username, hashedPassword);
};

export const login = async (username: string, password: string) => {
  if (typeof username !== "string" || !username || /\s/u.test(username)) {
    throw new AppError(
      "INVALID_USERNAME",
      "Username must be a non-empty string and contain no whitespace",
      400,
    );
  }

  if (typeof password !== "string" || !password) {
    throw new AppError(
      "INVALID_PASSWORD",
      "Password must be a non-empty string",
      400,
    );
  }

  const [user] = await authRepository.getUsername(username);

  if (!user) {
    throw new AppError("USER_NOT_FOUND", "Invalid username or password", 401);
  }

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    throw new AppError(
      "INVALID_CREDENTIALS",
      "Invalid username or password",
      401,
    );
  }

  if (Number(user.is_active) !== 1) {
    throw new AppError(
      "ACCOUNT_INACTIVE",
      "Invalid username or password",
      401,
    );
  }

  const payload: IPayload = {
    id: user.id,
    uuid: user.uuid,
    role: user.role,
  };

  const token = jwt.sign(payload, process.env.JWT_SECRET as string, jwtSignOptions);

  return {
    token,
    user: {
      uuid: user.uuid,
    },
  };
};
