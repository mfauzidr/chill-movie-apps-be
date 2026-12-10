import { Router } from "express";
import {
  createContent,
  deactivateContent,
  getAllContents,
  getContentByUuid,
  restoreContent,
  updateContent,
} from "./contents.handler";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { contentImageUploader } from "../../middlewares/upload.middleware";

const contentsRouter = Router();

contentsRouter.get("/", getAllContents);
contentsRouter.get("/:uuid", getContentByUuid);
contentsRouter.post(
  "/",
  authMiddleware(["admin"]),
  contentImageUploader,
  createContent,
);
contentsRouter.patch(
  "/:uuid",
  authMiddleware(["admin"]),
  contentImageUploader,
  updateContent,
);
contentsRouter.patch(
  "/:uuid/deactivate",
  authMiddleware(["admin"]),
  deactivateContent,
);
contentsRouter.patch(
  "/:uuid/restore",
  authMiddleware(["admin"]),
  restoreContent,
);

export default contentsRouter;
