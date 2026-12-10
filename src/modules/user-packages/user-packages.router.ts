import { Router } from "express";
import {
  createUserPackage,
  getAllUserPackages,
  getUserPackageById,
  getUserPackagesByUser,
  updateUserPackage,
} from "./user-packages.handler";
import { authMiddleware } from "../../middlewares/auth.middleware";

export const userPackagesRouter = Router();

userPackagesRouter.get("/", authMiddleware(["admin"]), getAllUserPackages);
userPackagesRouter.get("/:id", authMiddleware(["admin"]), getUserPackageById);
userPackagesRouter.patch("/:id", authMiddleware(["admin"]), updateUserPackage);

export const userPackagesByUserRouter = Router({ mergeParams: true });

userPackagesByUserRouter.get(
  "/",
  authMiddleware(["admin"]),
  getUserPackagesByUser,
);
userPackagesByUserRouter.post(
  "/",
  authMiddleware(["admin"]),
  createUserPackage,
);
