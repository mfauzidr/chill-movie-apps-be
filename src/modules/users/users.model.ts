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

export type UserRole = "admin" | "user";
export type UserSortField = "username" | "created_at";
export type UserSortOrder = "asc" | "desc";

export interface IUserListOptions {
  role?: UserRole;
  is_active?: boolean;
  is_verified?: boolean;
  search?: string;
  sort_by?: UserSortField;
  sort_order: UserSortOrder;
  page: number;
  limit: number;
}

export interface IUserListResult {
  records: Omit<IUser, "password">[];
  total_count: number;
  filtered_count: number;
  current_page: number;
  per_page: number;
  total_pages: number;
}
