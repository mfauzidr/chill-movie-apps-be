import { Router } from "express";
import {
  getAllMovies,
  getMovieByContentUuid,
  updateMovie,
} from "./movies.handler";

const router = Router();
router.get("/", getAllMovies);
router.get("/:content_uuid", getMovieByContentUuid);
router.patch("/:content_uuid", updateMovie);
export default router;
