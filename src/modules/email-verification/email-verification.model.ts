export interface IEmailVerificationBody {
  user_uuid: string;
  token_hash: string;
  expires_at: Date;
}

export interface IEmailVerification extends IEmailVerificationBody {
  id: number;
  created_at: Date;
}
