export interface IUserBody {
  username: string;
  email?: string | null;
  password: string;
  role: string;
  image?: string | null;
  is_active?: boolean;
}

export interface IUser extends IUserBody {
  id: number;
  uuid: string;
  is_verified?: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface IUserParams {
  uuid: string;
}
