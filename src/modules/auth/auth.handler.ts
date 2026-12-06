import { Request, Response } from "express";
import { IUserBody } from "../../modules/users/users.model";
import * as authServices from "./auth.service";
import { IAuthResponse, IUserResponse } from "../../shared/models/response.model";
import { AppError } from "../../shared/helper/appError";
import * as emailVerificationService from "../email-verification/email-verification.service";
import { IPayload } from "../../shared/models/payload.model";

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
    const body = validateAuthBody(req.body);
    const invalidFields = Object.keys(body).filter(
        (field) => field !== "username" && field !== "password",
    );
    if (invalidFields.length > 0) {
        throw new AppError(
            "INVALID_FIELD",
            "Public registration accepts only username and password",
            400,
        );
    }
    const { username, password } = body;

    const user = await authServices.register(username, password);

    res.status(201).json({
        success: true,
        message: "User registered successfully",
        results: [user],
    });
};

export const verifyEmail = async (
    req: Request<{}, {}, { token?: unknown }>,
    res: Response<IUserResponse>,
) => {
    const userPayload = (
        req as Request & { userPayload?: IPayload }
    ).userPayload;
    if (!userPayload) {
        throw new AppError("UNAUTHORIZED", "Unauthorized", 401);
    }

    const body = validateAuthBody(req.body);
    const token = (body as { token?: unknown }).token;
    if (typeof token !== "string" || !token.trim() || token.length > 255) {
        throw new AppError(
            "INVALID_VERIFICATION_TOKEN",
            "Verification token is invalid",
            400,
        );
    }

    await emailVerificationService.verifyEmailToken(token, userPayload.uuid);
    return res.status(200).json({
        success: true,
        message: "Email verified successfully",
    });
};

export const resendVerification = async (
    req: Request,
    res: Response<IUserResponse>,
) => {
    const userPayload = (
        req as Request & { userPayload?: IPayload }
    ).userPayload;
    if (!userPayload) {
        throw new AppError("UNAUTHORIZED", "Unauthorized", 401);
    }

    await emailVerificationService.resendVerification(userPayload.uuid);
    return res.status(200).json({
        success: true,
        message: "Verification email sent",
    });
};
