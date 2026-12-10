import { Router } from "express";
import {
  createPackage,
  deactivatePackage,
  getAllPackages,
  getPackageById,
  restorePackage,
  updatePackage,
} from "./packages.handler";
import { authMiddleware } from "../../middlewares/auth.middleware";

const packagesRouter = Router();

packagesRouter.get("/", getAllPackages);
packagesRouter.get("/:id", getPackageById);
packagesRouter.post("/", authMiddleware(["admin"]), createPackage);
packagesRouter.patch("/:id", authMiddleware(["admin"]), updatePackage);
packagesRouter.patch(
  "/:id/deactivate",
  authMiddleware(["admin"]),
  deactivatePackage,
);
packagesRouter.patch("/:id/restore", authMiddleware(["admin"]), restorePackage);

export default packagesRouter;
