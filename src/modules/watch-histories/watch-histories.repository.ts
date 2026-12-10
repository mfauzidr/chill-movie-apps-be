import { ResultSetHeader } from "mysql2";
import type { Knex } from "knex";
import db from "../../shared/config/knex";
import { AppError } from "../../shared/helper/appError";
import { IWatchHistory, IWatchHistoryBody } from "./watch-histories.model";

interface WatchHistoryRow {
  id: number;
  user_uuid: string;
  content_uuid: string;
  episode_id: number | null;
  progress_seconds: number;
  last_watched_at: Date;
  created_at: Date;
  updated_at: Date | null;
  content_title: string;
  content_type: "movie" | "series";
  episode_title: string | null;
  season_id: number | null;
  episode_number: number | null;
  duration: number;
}

const watchHistorySelect = `
  SELECT
    wh.id,
    wh.user_uuid,
    wh.content_uuid,
    wh.episode_id,
    wh.progress_seconds,
    wh.last_watched_at,
    wh.created_at,
    wh.updated_at,
    c.title AS content_title,
    c.content_type,
    e.title AS episode_title,
    s.id AS season_id,
    e.episode_number,
    COALESCE(m.duration, e.duration) AS duration
  FROM watch_histories wh
  INNER JOIN contents c ON c.uuid = wh.content_uuid
  LEFT JOIN movies m ON m.content_uuid = c.uuid
  LEFT JOIN episodes e ON e.id = wh.episode_id
  LEFT JOIN seasons s ON s.id = e.season_id
`;

const mapRows = (rows: WatchHistoryRow[]): IWatchHistory[] =>
  rows.map((row) => ({
    id: row.id,
    user_uuid: row.user_uuid,
    content_uuid: row.content_uuid,
    episode_id: row.episode_id,
    progress_seconds: row.progress_seconds,
    progress_percent: Math.min(
      100,
      Math.floor((row.progress_seconds / row.duration) * 100),
    ),
    last_watched_at: row.last_watched_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    content: {
      uuid: row.content_uuid,
      title: row.content_title,
      content_type: row.content_type,
    },
    episode:
      row.episode_id === null || row.season_id === null
        ? null
        : {
            id: row.episode_id,
            season_id: row.season_id,
            title: row.episode_title,
            episode_number: row.episode_number as number,
          },
  }));

const findRows = async (
  where: string,
  values: Array<string | number>,
  executor: Knex | Knex.Transaction = db,
): Promise<IWatchHistory[]> => {
  const [rows] = await executor.raw(
    `${watchHistorySelect} WHERE ${where}`,
    values,
  );
  return mapRows(rows as WatchHistoryRow[]);
};

export const findByUserUuid = async (
  user_uuid: string,
): Promise<IWatchHistory[]> =>
  findRows("wh.user_uuid = ? ORDER BY wh.last_watched_at DESC", [user_uuid]);

export const findByUserAndContent = async (
  user_uuid: string,
  content_uuid: string,
): Promise<IWatchHistory[]> =>
  findRows("wh.user_uuid = ? AND wh.content_uuid = ?", [
    user_uuid,
    content_uuid,
  ]);

export const upsert = async (
  user_uuid: string,
  content_uuid: string,
  data: IWatchHistoryBody,
): Promise<IWatchHistory[]> =>
  db.transaction(async (trx) => {
    const [userRows] = await trx.raw(
      "SELECT uuid FROM users WHERE uuid = ? FOR UPDATE",
      [user_uuid],
    );
    if (!(userRows as Array<{ uuid: string }>).length) {
      throw new AppError("NOT_FOUND", "User Not Found", 404);
    }

    const [contentRows] = await trx.raw(
      `SELECT c.content_type, m.duration AS movie_duration
       FROM contents c
       LEFT JOIN movies m ON m.content_uuid = c.uuid
       WHERE c.uuid = ?
       FOR UPDATE`,
      [content_uuid],
    );
    const content = (
      contentRows as Array<{
        content_type: "movie" | "series";
        movie_duration: number | null;
      }>
    )[0];
    if (!content) {
      throw new AppError("NOT_FOUND", "Content Not Found", 404);
    }

    let duration: number;
    if (content.content_type === "movie") {
      if (content.movie_duration === null) {
        throw new AppError("NOT_FOUND", "Movie Details Not Found", 404);
      }
      if (data.episode_id !== undefined && data.episode_id !== null) {
        throw new AppError(
          "INVALID_EPISODE_ID",
          "Movies cannot have an episode_id",
          400,
        );
      }
      duration = content.movie_duration;
    } else {
      if (data.episode_id === undefined || data.episode_id === null) {
        throw new AppError(
          "REQUIRED_EPISODE_ID",
          "Series watch histories require an episode_id",
          400,
        );
      }
      const [episodeRows] = await trx.raw(
        `SELECT e.id, e.duration
         FROM episodes e
         INNER JOIN seasons s ON s.id = e.season_id
         WHERE e.id = ? AND s.content_uuid = ?
         FOR UPDATE`,
        [data.episode_id, content_uuid],
      );
      const episode = (
        episodeRows as Array<{ id: number; duration: number }>
      )[0];
      if (!episode) {
        throw new AppError(
          "INVALID_EPISODE_ID",
          "Episode does not belong to the specified series",
          400,
        );
      }
      duration = episode.duration;
    }

    const progress_seconds = Math.min(data.progress_seconds, duration);

    await trx.raw(
      `INSERT INTO watch_histories
         (user_uuid, content_uuid, episode_id, progress_seconds, last_watched_at)
       VALUES (?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE
         episode_id = VALUES(episode_id),
         progress_seconds = VALUES(progress_seconds),
         last_watched_at = NOW(),
         updated_at = NOW()`,
      [user_uuid, content_uuid, data.episode_id ?? null, progress_seconds],
    );

    return findRows(
      "wh.user_uuid = ? AND wh.content_uuid = ?",
      [user_uuid, content_uuid],
      trx,
    );
  });

export const deleteByUserAndContent = async (
  user_uuid: string,
  content_uuid: string,
): Promise<number> => {
  const [result] = await db.raw(
    "DELETE FROM watch_histories WHERE user_uuid = ? AND content_uuid = ?",
    [user_uuid, content_uuid],
  );
  return (result as ResultSetHeader).affectedRows;
};
