import { createHash, randomUUID } from "crypto";

export interface IEmailVerificationToken {
  token: string;
  token_hash: string;
}

export const hashEmailVerificationToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

export const generateEmailVerificationToken = (): IEmailVerificationToken => {
  const token = randomUUID();
  const token_hash = hashEmailVerificationToken(token);

  return { token, token_hash };
};
