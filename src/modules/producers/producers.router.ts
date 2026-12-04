import { Router } from "express";
import {
  createProducer,
  deleteProducer,
  getAllProducers,
  getProducerById,
  updateProducer,
} from "./producers.handler";
import { authMiddleware } from "../../middlewares/auth.middleware";

const producersRouter = Router();

producersRouter.get("/", getAllProducers);
producersRouter.get("/:id", getProducerById);
producersRouter.post("/", authMiddleware(["admin"]), createProducer);
producersRouter.patch("/:id", authMiddleware(["admin"]), updateProducer);
producersRouter.delete("/:id", authMiddleware(["admin"]), deleteProducer);

export default producersRouter;
