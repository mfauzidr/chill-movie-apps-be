import { AppError } from "../../shared/helper/appError";
import * as authRepository from "./auth.repository";
import bcrypt from "bcrypt";
import { codePointLength } from "../../shared/helper/textValidation";
import { IPayload } from "../../shared/models/payload.model";
import jwt from "jsonwebtoken";
import { jwtSignOptions } from "../../middlewares/auth.middleware";

export const register = async (username: string, password: string) => {

  const normalizedUsername = username?.trim();
  const normalizedPassword = password?.trim();

  if (
    typeof username !== "string" ||
    codePointLength(normalizedUsername) < 6 ||
    codePointLength(normalizedUsername) > 50
  ) {
    throw new AppError(
      "INVALID_USERNAME",
      "Username must be between 6 and 50 characters",
      400,
    );
  }

  if (
    typeof password !== "string" ||
    codePointLength(normalizedPassword) < 8 ||
    codePointLength(normalizedPassword) > 50
  ) {
    throw new AppError(
      "INVALID_PASSWORD",
      "Password must be between 8 and 50 characters",
      400,
    );
  }

  const existingUser = await authRepository.findExsistingUsername(
    username.trim(),
  );

  if (existingUser.length > 0) {
    throw new AppError(
      "USERNAME_ALREADY_EXISTS",
      "Username already registered",
      409,
    );
  }

  const hashedPassword = await bcrypt.hash(normalizedPassword, 10);

  return await authRepository.register(normalizedUsername, hashedPassword);
};

export const login = async (username: string, password: string) => {
  if (typeof username !== "string" || !username.trim()) {
    throw new AppError(
      "INVALID_USERNAME",
      "Username must be a non-empty string",
      400,
    );
  }

  if (typeof password !== "string" || !password.trim()) {
    throw new AppError(
      "INVALID_PASSWORD",
      "Password must be a non-empty string",
      400,
    );
  }

  const [user] = await authRepository.getUsername(username.trim());

  if (!user) {
    throw new AppError("USER_NOT_FOUND", "Invalid username or password", 404);
  }

  const isMatch = await bcrypt.compare(password.trim(), user.password);

  if (!isMatch) {
    throw new AppError(
      "INVALID_CREDENTIALS",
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
