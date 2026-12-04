import { Router } from "express";
import {
  getAllMovies,
  getMovieByContentUuid,
  updateMovie,
} from "./movies.handler";
import { authMiddleware } from "../../middlewares/auth.middleware";

const router = Router();
router.get("/", getAllMovies);
router.get("/:content_uuid", getMovieByContentUuid);
router.patch("/:content_uuid", authMiddleware(["admin"]), updateMovie);
export default router;
