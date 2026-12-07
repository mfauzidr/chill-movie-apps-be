import { Router } from "express";
import {
  deleteUsers,
  getAllUsers,
  getUserByUuid,
  createUser,
  updateUser,
} from "./users.handler";
import {
  authMiddleware,
  authorizeUserUuid,
} from "../../middlewares/auth.middleware";
import { userImageUploader } from "../../middlewares/upload.middleware";

const usersRouter = Router();

usersRouter.get("/", authMiddleware(["admin"]), getAllUsers);
usersRouter.get(
  "/:uuid",
  authMiddleware(["admin", "user"]),
  authorizeUserUuid("uuid"),
  getUserByUuid,
);
usersRouter.post(
  "/",
  authMiddleware(["admin"]),
  userImageUploader,
  createUser,
);
usersRouter.patch(
  "/:uuid",
  authMiddleware(["admin", "user"]),
  authorizeUserUuid("uuid"),
  userImageUploader,
  updateUser,
);
usersRouter.delete("/:uuid", authMiddleware(["admin"]), deleteUsers);

export default usersRouter;
