import { Router } from "express";
import {
  addContentToMyList,
  getMyList,
  removeContentFromMyList,
} from "./my-lists.handler";
import {
  authMiddleware,
  authorizeUserUuid,
} from "../../middlewares/auth.middleware";

const myListsRouter = Router({ mergeParams: true });

myListsRouter.get(
  "/",
  authMiddleware(["admin", "user"]),
  authorizeUserUuid("user_uuid"),
  getMyList,
);
myListsRouter.post(
  "/",
  authMiddleware(["admin", "user"]),
  authorizeUserUuid("user_uuid"),
  addContentToMyList,
);
myListsRouter.delete(
  "/:content_uuid",
  authMiddleware(["admin", "user"]),
  authorizeUserUuid("user_uuid"),
  removeContentFromMyList,
);

export default myListsRouter;
