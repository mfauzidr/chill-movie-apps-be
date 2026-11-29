import { Router } from "express";
import {
  getAllPayments,
  getPaymentByUuid,
  getPaymentByOrderUuid,
  updatePayment,
} from "./payments.handler";

const paymentsRouter = Router();

paymentsRouter.get("/", getAllPayments);
paymentsRouter.get("/order/:order_uuid", getPaymentByOrderUuid);
paymentsRouter.get("/:uuid", getPaymentByUuid);
paymentsRouter.patch("/:uuid", updatePayment);

export default paymentsRouter;
