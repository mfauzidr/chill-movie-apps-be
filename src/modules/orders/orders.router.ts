import { Router } from "express";
import {
  createOrder,
  getAllOrders,
  getOrderById,
  getOrdersByUser,
} from "./orders.handler";
import {
  authMiddleware,
  authorizeUserUuid,
} from "../../middlewares/auth.middleware";

export const ordersRouter = Router();

ordersRouter.get("/", authMiddleware(["admin"]), getAllOrders);
ordersRouter.get("/:id", authMiddleware(["admin", "user"]), getOrderById);

export const ordersByUserRouter = Router({ mergeParams: true });

ordersByUserRouter.get(
  "/",
  authMiddleware(["admin", "user"]),
  authorizeUserUuid("user_uuid"),
  getOrdersByUser,
);
ordersByUserRouter.post(
  "/",
  authMiddleware(["admin", "user"]),
  authorizeUserUuid("user_uuid"),
  createOrder,
);
