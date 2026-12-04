import jwt, { SignOptions, VerifyOptions } from "jsonwebtoken";
import { NextFunction, Request, Response } from "express";
import { AppParams } from "../shared/models/params.model";
import { IAuthResponse } from "../shared/models/response.model";
import { IPayload } from "../shared/models/payload.model";
import { AppError } from "../shared/helper/appError";

export const jwtSignOptions: SignOptions = {
  expiresIn: "15m",
  issuer: process.env.JWT_ISSUER,
};

export const jwtVerifyOptions: VerifyOptions = {
  issuer: process.env.JWT_ISSUER,
};

export const authMiddleware =
  (role: string[]) =>
  (
    req: Request<AppParams>,
    res: Response<IAuthResponse>,
    next: NextFunction,
  ) => {
    const bearerToken = req.header("Authorization");

    if (!bearerToken || !bearerToken.startsWith("Bearer ")) {
      return res.status(403).json({
        success: false,
        message: "Forbidden",
        err: "Forbidden Access",
      });
    }
    const token = bearerToken.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
        err: "Missing token",
      });
    }

    jwt.verify(
      token,
      process.env.JWT_SECRET as string,
      jwtVerifyOptions,
      (err, payload) => {
        if (err) {
          return res.status(403).json({
            message: err.message,
            err: err.name,
          });
        }
        if (role && !role.includes((payload as IPayload).role as string)) {
          return res.status(401).json({
            message: "Unauthorized",
            err: "Unauthorized Access",
          });
        }
        (req as Request<AppParams> & { userPayload?: IPayload }).userPayload =
          payload as IPayload;
        next();
      },
    );
  };

export const authorizeUserUuid = (paramName: string) =>
  (
    req: Request<AppParams>,
    res: Response<IAuthResponse>,
    next: NextFunction,
  ) => {
    const userPayload = (
      req as Request<AppParams> & { userPayload?: IPayload }
    ).userPayload;
    const params = req.params as Record<string, string>;

    if (!userPayload) {
      return next(new AppError("UNAUTHORIZED", "Unauthorized", 401));
    }

    if (
      userPayload.role !== "admin" &&
      userPayload.uuid !== params[paramName]
    ) {
      return next(
        new AppError("FORBIDDEN", "You can only access your own data", 403),
      );
    }

    return next();
  };

export const redirectIfAuthenticated = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const token = req.cookies?.token || req.headers.authorization?.split(" ")[1];

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET as string);
      if (decoded) {
        res.redirect("/");
        return;
      }
    } catch (err) {
      return next();
    }
  }
  next();
};
