export interface IEpisode {
  id: number;
  season_id: number;
  title: string | null;
  episode_number: number;
  duration: number;
  created_at: Date;
  updated_at: Date | null;
}
export interface IEpisodeBody {
  title?: string | null;
  episode_number?: number;
  duration?: number;
}
export interface IEpisodeParams {
  id: string;
  season_id: string;
}
