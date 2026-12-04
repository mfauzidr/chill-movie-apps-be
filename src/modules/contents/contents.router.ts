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

const contentsRouter = Router();

contentsRouter.get("/", getAllContents);
contentsRouter.get("/:uuid", getContentByUuid);
contentsRouter.post("/", authMiddleware(["admin"]), createContent);
contentsRouter.patch("/:uuid", authMiddleware(["admin"]), updateContent);
contentsRouter.patch("/:uuid/deactivate", authMiddleware(["admin"]), deactivateContent);
contentsRouter.patch("/:uuid/restore", authMiddleware(["admin"]), restoreContent);

export default contentsRouter;
