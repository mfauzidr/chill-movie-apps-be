export interface IWatchHistoryParams {
  user_uuid: string;
  content_uuid: string;
}

export interface IWatchHistoryUserParams {
  user_uuid: string;
}

export interface IWatchHistoryBody {
  episode_id?: number | null;
  progress_seconds: number;
}

export interface IWatchHistoryContent {
  uuid: string;
  title: string;
  content_type: "movie" | "series";
}

export interface IWatchHistoryEpisode {
  id: number;
  season_id: number;
  title: string | null;
  episode_number: number;
}

export interface IWatchHistory {
  id: number;
  user_uuid: string;
  content_uuid: string;
  episode_id: number | null;
  progress_seconds: number;
  progress_percent: number;
  last_watched_at: Date;
  created_at: Date;
  updated_at: Date | null;
  content: IWatchHistoryContent;
  episode: IWatchHistoryEpisode | null;
}
