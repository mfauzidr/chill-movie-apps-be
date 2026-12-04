import { Router } from "express";
import {
  createEpisode,
  deleteEpisode,
  getEpisodeById,
  getEpisodesBySeason,
  updateEpisode,
} from "./episodes.handler";
import { authMiddleware } from "../../middlewares/auth.middleware";

export const episodesBySeasonRouter = Router({ mergeParams: true });

episodesBySeasonRouter.get("/", getEpisodesBySeason);
episodesBySeasonRouter.post("/", authMiddleware(["admin"]), createEpisode);

export const episodesRouter = Router();

episodesRouter.get("/:id", getEpisodeById);
episodesRouter.patch("/:id", authMiddleware(["admin"]), updateEpisode);
episodesRouter.delete("/:id", authMiddleware(["admin"]), deleteEpisode);
