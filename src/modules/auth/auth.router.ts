import { Router } from "express";
import {
  login,
  register,
  resendVerification,
  verifyEmail,
} from "./auth.handler";
import { authMiddleware } from "../../middlewares/auth.middleware";

const authRouter = Router();

authRouter.post("/login", login);
authRouter.post("/register", register);
authRouter.post(
  "/verify-email",
  authMiddleware(["admin", "user"]),
  verifyEmail,
);
authRouter.post(
  "/resend-verification",
  authMiddleware(["admin", "user"]),
  resendVerification,
);

export default authRouter;
