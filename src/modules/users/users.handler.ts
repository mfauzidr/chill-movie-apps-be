import { Request, Response } from "express";
import { IUserBody, IUserParams } from "./users.model";
import * as userServices from "./users.service";
import { AppError } from "../../shared/helper/appError";
import { IUserResponse } from "../../shared/models/response.model";
import { IPayload } from "../../shared/models/payload.model";

export const getAllUsers = async (
  req: Request,
  res: Response<IUserResponse>,
) => {
  const users = await userServices.findAll(req.query);

  res.status(200).json({
    success: true,
    message: "Users Retrieved Successfully.",
    meta: {
      total_count: users.total_count,
      filtered_count: users.filtered_count,
      current_page: users.current_page,
      per_page: users.per_page,
      total_pages: users.total_pages,
    },
    results: users.records,
  });
};

export const getUserByUuid = async (
  req: Request<IUserParams>,
  res: Response<IUserResponse>,
) => {
  const { uuid } = req.params;
  if (!uuid) {
    throw new AppError("NO_ID", "UUID must be provided", 400);
  }

  const user = await userServices.findByUuid(uuid);

  if (user.length === 0) {
    throw new AppError("NOT_FOUND", "User Not Found", 404);
  }

  res.status(200).json({
    success: true,
    message: "User Retrieved Successfully.",
    results: user,
  });
};

export const createUser = async (
  req: Request<{}, {}, IUserBody>,
  res: Response<IUserResponse>,
) => {
  const user = await userServices.insert(req.body, req.file);

  return res.status(201).json({
    success: true,
    message: "User Created Successfully.",
    results: user,
  });
};

export const updateUser = async (
  req: Request<{ uuid: string }, {}, Partial<IUserBody>>,
  res: Response<IUserResponse>,
): Promise<Response> => {
  const { uuid } = req.params;

  if (!uuid) {
    throw new AppError("NO_ID", "UUID must be provided", 400);
  }

  const userPayload = (
    req as Request<{ uuid: string }> & { userPayload?: IPayload }
  ).userPayload;
  if (!userPayload) {
    throw new AppError("UNAUTHORIZED", "Unauthorized", 401);
  }

  const user = await userServices.update(
    uuid,
    req.body,
    userPayload.role,
    req.file,
  );

  if (user.length === 0) {
    throw new AppError("NOT_FOUND", "User not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "User updated successfully",
    results: user,
  });
};

export const deleteUsers = async (
  req: Request<{ uuid: string }>,
  res: Response<IUserResponse>,
): Promise<Response> => {
  const { uuid } = req.params;
  if (!uuid || uuid === ":uuid") {
    throw new AppError("NO_ID", "UUID must be provided", 400);
  }

  await userServices.deleteUser(uuid);

  return res.json({
    success: true,
    message: "User deleted successfully",
  });
};
