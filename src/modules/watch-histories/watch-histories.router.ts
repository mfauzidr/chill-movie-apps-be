import { Router } from "express";
import {
  deleteWatchHistory,
  getWatchHistories,
  getWatchHistory,
  putWatchHistory,
} from "./watch-histories.handler";

const watchHistoriesRouter = Router({ mergeParams: true });

watchHistoriesRouter.get("/", getWatchHistories);
watchHistoriesRouter.get("/:content_uuid", getWatchHistory);
watchHistoriesRouter.put("/:content_uuid", putWatchHistory);
watchHistoriesRouter.delete("/:content_uuid", deleteWatchHistory);

export default watchHistoriesRouter;
