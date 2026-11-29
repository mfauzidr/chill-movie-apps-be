export interface ISeason {
  id: number;
  content_uuid: string;
  name: string;
  created_at: Date;
  updated_at: Date | null;
}
export interface ISeasonBody {
  name: string;
}
export interface ISeasonParams {
  id: string;
  content_uuid: string;
}
