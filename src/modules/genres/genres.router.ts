import { Router } from "express";
import {
  createGenre,
  deleteGenre,
  getAllGenres,
  getGenreById,
  updateGenre,
} from "./genres.handler";
import { authMiddleware } from "../../middlewares/auth.middleware";

const genresRouter = Router();

genresRouter.get("/", getAllGenres);
genresRouter.get("/:id", getGenreById);
genresRouter.post("/", authMiddleware(["admin"]), createGenre);
genresRouter.patch("/:id", authMiddleware(["admin"]), updateGenre);
genresRouter.delete("/:id", authMiddleware(["admin"]), deleteGenre);

export default genresRouter;
