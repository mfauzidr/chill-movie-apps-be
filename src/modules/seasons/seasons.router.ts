import { Router } from "express";
import {
  createSeason,
  deleteSeason,
  getSeasonById,
  getSeasonsByContent,
  updateSeason,
} from "./seasons.handler";

export const seasonsByContentRouter = Router({ mergeParams: true });
seasonsByContentRouter.get("/", getSeasonsByContent);
seasonsByContentRouter.post("/", createSeason);

export const seasonsRouter = Router();

seasonsRouter.get("/:id", getSeasonById);
seasonsRouter.patch("/:id", updateSeason);
seasonsRouter.delete("/:id", deleteSeason);
