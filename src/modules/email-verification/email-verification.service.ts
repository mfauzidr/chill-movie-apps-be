import type { Knex } from "knex";
import * as emailVerificationRepository from "./email-verification.repository";
import { generateEmailVerificationToken } from "./email-verification.token";
import { createEmailVerificationTemplate } from "./email-verification.template";
import { mailTransporter, SMTP_FROM } from "../../shared/config/mail.config";
import { logger } from "../../shared/logger/logger";
import db from "../../shared/config/knex";
import * as usersRepository from "../users/users.repository";
import { AppError } from "../../shared/helper/appError";
import { hashEmailVerificationToken } from "./email-verification.token";

const verificationLifetimeMs = 30 * 60 * 1000;
const resendCooldownMs = 60 * 1000;
const failedDeliveryUserUuids = new Set<string>();

export interface IVerificationEmailDelivery {
  user_uuid: string;
  email: string;
  token: string;
}

export const createVerificationRecord = async (
  user_uuid: string,
  email: string,
  trx: Knex.Transaction,
): Promise<IVerificationEmailDelivery> => {
  const { token, token_hash } = generateEmailVerificationToken();

  await emailVerificationRepository.insert(
    {
      user_uuid,
      token_hash,
      expires_at: new Date(Date.now() + verificationLifetimeMs),
    },
    trx,
  );

  return { user_uuid, email, token };
};

export const sendVerificationEmail = async (
  delivery: IVerificationEmailDelivery,
): Promise<void> => {
  try {
    const template = createEmailVerificationTemplate(delivery.token);
    await mailTransporter.sendMail({
      from: SMTP_FROM,
      to: delivery.email,
      ...template,
    });
    failedDeliveryUserUuids.delete(delivery.user_uuid);
  } catch {
    failedDeliveryUserUuids.add(delivery.user_uuid);
    logger.warn("Email verification delivery failed");
    throw new AppError(
      "EMAIL_DELIVERY_FAILED",
      "Unable to send verification email. Please try again later.",
      503,
    );
  }
};

export const verifyEmailToken = async (
  token: string,
  authenticatedUserUuid: string,
): Promise<void> => {
  if (typeof token !== "string" || !token.trim() || token.length > 255) {
    throw new AppError(
      "INVALID_VERIFICATION_TOKEN",
      "Verification token is invalid",
      400,
    );
  }

  const token_hash = hashEmailVerificationToken(token);

  await db.transaction(async (trx) => {
    const candidate = await emailVerificationRepository.findByTokenHash(
      token_hash,
      trx,
    );
    if (!candidate) {
      throw new AppError(
        "INVALID_VERIFICATION_TOKEN",
        "Verification token is invalid",
        400,
      );
    }
    if (candidate.user_uuid !== authenticatedUserUuid) {
      throw new AppError(
        "INVALID_VERIFICATION_TOKEN",
        "Verification token is invalid",
        400,
      );
    }

    const user = await usersRepository.findEmailVerificationStateForUpdate(
      candidate.user_uuid,
      trx,
    );
    if (!user) {
      throw new AppError(
        "INVALID_VERIFICATION_TOKEN",
        "Verification token is invalid",
        400,
      );
    }

    const verification = await emailVerificationRepository.findByTokenHash(
      token_hash,
      trx,
      true,
    );
    if (
      !verification ||
      verification.user_uuid !== authenticatedUserUuid ||
      verification.user_uuid !== user.uuid
    ) {
      throw new AppError(
        "INVALID_VERIFICATION_TOKEN",
        "Verification token is invalid",
        400,
      );
    }

    const expiresAt = new Date(verification.expires_at).getTime();
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      throw new AppError(
        "EXPIRED_VERIFICATION_TOKEN",
        "Verification token has expired",
        400,
      );
    }

    await usersRepository.markEmailVerified(user.uuid, trx);
    await emailVerificationRepository.deleteByTokenHash(token_hash, trx);
  });
};

export const resendVerification = async (
  user_uuid: string,
): Promise<void> => {
  const delivery = await db.transaction(async (trx) => {
    const user = await usersRepository.findEmailVerificationStateForUpdate(
      user_uuid,
      trx,
    );
    if (!user) {
      throw new AppError("NOT_FOUND", "User not found", 404);
    }
    if (Number(user.is_verified) === 1) {
      throw new AppError(
        "EMAIL_ALREADY_VERIFIED",
        "Email is already verified",
        409,
      );
    }
    if (!user.email) {
      throw new AppError("EMAIL_REQUIRED", "No email address is set", 400);
    }

    const existing = await emailVerificationRepository.findByUserUuid(
      user_uuid,
      trx,
      true,
    );
    if (existing && !failedDeliveryUserUuids.has(user_uuid)) {
      const createdAt = new Date(existing.created_at).getTime();
      if (
        Number.isFinite(createdAt) &&
        Date.now() - createdAt < resendCooldownMs
      ) {
        throw new AppError(
          "RESEND_RATE_LIMITED",
          "Please wait before requesting another verification email",
          429,
        );
      }
    }

    await emailVerificationRepository.deleteByUserUuid(user_uuid, trx);
    return createVerificationRecord(user_uuid, user.email, trx);
  });

  await sendVerificationEmail(delivery);
};
