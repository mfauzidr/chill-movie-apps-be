import { Router } from "express";
import {
  createSeason,
  deleteSeason,
  getSeasonById,
  getSeasonsByContent,
  updateSeason,
} from "./seasons.handler";
import { authMiddleware } from "../../middlewares/auth.middleware";

export const seasonsByContentRouter = Router({ mergeParams: true });
seasonsByContentRouter.get("/", getSeasonsByContent);
seasonsByContentRouter.post("/", authMiddleware(["admin"]), createSeason);

export const seasonsRouter = Router();

seasonsRouter.get("/:id", getSeasonById);
seasonsRouter.patch("/:id", authMiddleware(["admin"]), updateSeason);
seasonsRouter.delete("/:id", authMiddleware(["admin"]), deleteSeason);
