import { Router } from "express";
import {
  deleteWatchHistory,
  getWatchHistories,
  getWatchHistory,
  putWatchHistory,
} from "./watch-histories.handler";
import {
  authMiddleware,
  authorizeUserUuid,
} from "../../middlewares/auth.middleware";

const watchHistoriesRouter = Router({ mergeParams: true });

watchHistoriesRouter.get(
  "/",
  authMiddleware(["admin", "user"]),
  authorizeUserUuid("user_uuid"),
  getWatchHistories,
);
watchHistoriesRouter.get(
  "/:content_uuid",
  authMiddleware(["admin", "user"]),
  authorizeUserUuid("user_uuid"),
  getWatchHistory,
);
watchHistoriesRouter.put(
  "/:content_uuid",
  authMiddleware(["admin", "user"]),
  authorizeUserUuid("user_uuid"),
  putWatchHistory,
);
watchHistoriesRouter.delete(
  "/:content_uuid",
  authMiddleware(["admin", "user"]),
  authorizeUserUuid("user_uuid"),
  deleteWatchHistory,
);

export default watchHistoriesRouter;
