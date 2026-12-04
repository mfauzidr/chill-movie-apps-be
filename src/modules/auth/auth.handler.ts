import { Request, Response } from "express";
import { IUserBody } from "../../modules/users/users.model";
import * as authServices from "./auth.service";
import { IAuthResponse, IUserResponse } from "../../shared/models/response.model";
import { AppError } from "../../shared/helper/appError";

const validateAuthBody = (body: unknown): IUserBody => {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError(
      "INVALID_BODY",
      "Request body must be a valid object",
      400,
    );
  }

  return body as IUserBody;
};

export const login = async (
  req: Request<{}, {}, IUserBody>,
  res: Response<IAuthResponse>,
) => {
  const { username, password } = validateAuthBody(req.body);

  const { token, user } = await authServices.login(username, password);

  res.status(200).json({
    success: true,
    message: "Login successful",
    results: [{ token }],
    uuid: user.uuid,
  });
};

export const register = async (
    req: Request<{}, {}, IUserBody>,
    res: Response<IUserResponse>,
) => {
    const { username, password } = validateAuthBody(req.body);

    const user = await authServices.register(username, password);

    res.status(201).json({
        success: true,
        message: "User registered successfully",
        results: [user],
    });
};
