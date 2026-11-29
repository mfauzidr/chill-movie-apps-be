export interface IMovie {
  content_uuid: string;
  duration: number;
  created_at: Date;
  updated_at: Date | null;
}

export interface IMovieParams {
  content_uuid: string;
}
export interface IMovieUpdateBody {
  duration: number;
}
