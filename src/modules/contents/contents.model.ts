export type ContentType = "movie" | "series";
export type ContentSortField = "title" | "release_date" | "created_at";
export type SortOrder = "asc" | "desc";

export interface IContentListOptions {
  content_type?: ContentType;
  genre?: string;
  cast_id?: number;
  producer_id?: number;
  is_premium?: boolean;
  search?: string;
  sort_by?: ContentSortField;
  sort_order: SortOrder;
  page: number;
  limit: number;
}

export interface IContentListResult {
  records: IContent[];
  total_count: number;
  filtered_count: number;
  current_page: number;
  per_page: number;
  total_pages: number;
}

export interface IContentCreateBody {
  title: string;
  release_date: string;
  synopsis: string;
  age_rating: string;
  poster: string;
  banner: string;
  content_type: ContentType;
  is_premium?: boolean;
  is_active?: boolean;
  genre_ids?: number[];
  cast_ids?: number[];
  producer_ids?: number[];
  duration?: number;
}

export type IContentUpdateBody = Partial<
  Pick<
    IContentCreateBody,
    | "title"
    | "release_date"
    | "synopsis"
    | "age_rating"
    | "poster"
    | "banner"
    | "content_type"
    | "is_premium"
  >
>;

export interface IContentRelation {
  id: number;
  name: string;
}

export interface IContent {
  id: number;
  uuid: string;
  title: string;
  release_date: string;
  synopsis: string;
  age_rating: string;
  poster: string;
  banner: string;
  content_type: ContentType;
  is_premium: boolean;
  is_active: boolean;
  created_at: Date;
  updated_at: Date | null;
  genres: IContentRelation[];
  casts: IContentRelation[];
  producers: IContentRelation[];
}

export interface IContentParams {
  uuid: string;
}
