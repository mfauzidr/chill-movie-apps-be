import { Router } from "express";
import {
  createCast,
  deleteCast,
  getAllCasts,
  getCastById,
  updateCast,
} from "./casts.handler";
import { authMiddleware } from "../../middlewares/auth.middleware";

const castsRouter = Router();

castsRouter.get("/", getAllCasts);
castsRouter.get("/:id", getCastById);
castsRouter.post("/", authMiddleware(["admin"]), createCast);
castsRouter.patch("/:id", authMiddleware(["admin"]), updateCast);
castsRouter.delete("/:id", authMiddleware(["admin"]), deleteCast);

export default castsRouter;
