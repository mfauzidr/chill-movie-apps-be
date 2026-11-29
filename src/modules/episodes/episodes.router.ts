import { Router } from "express";
import {
  createEpisode,
  deleteEpisode,
  getEpisodeById,
  getEpisodesBySeason,
  updateEpisode,
} from "./episodes.handler";

export const episodesBySeasonRouter = Router({ mergeParams: true });

episodesBySeasonRouter.get("/", getEpisodesBySeason);
episodesBySeasonRouter.post("/", createEpisode);

export const episodesRouter = Router();

episodesRouter.get("/:id", getEpisodeById);
episodesRouter.patch("/:id", updateEpisode);
episodesRouter.delete("/:id", deleteEpisode);
