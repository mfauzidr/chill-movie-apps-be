import { Router } from "express";
import {
  getAllPayments,
  getPaymentByUuid,
  getPaymentByOrderUuid,
  updatePayment,
} from "./payments.handler";
import { authMiddleware } from "../../middlewares/auth.middleware";

const paymentsRouter = Router();

paymentsRouter.get("/", authMiddleware(["admin"]), getAllPayments);
paymentsRouter.get(
  "/order/:order_uuid",
  authMiddleware(["admin"]),
  getPaymentByOrderUuid,
);
paymentsRouter.get("/:uuid", authMiddleware(["admin"]), getPaymentByUuid);
paymentsRouter.patch("/:uuid", authMiddleware(["admin"]), updatePayment);

export default paymentsRouter;
