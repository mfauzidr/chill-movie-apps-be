import { ResultSetHeader } from "mysql2";
import db from "../../shared/config/knex";
import { AppError } from "../../shared/helper/appError";
import { IEpisode, IEpisodeBody } from "./episodes.model";

const select =
  "SELECT id, season_id, title, episode_number, duration, created_at, updated_at FROM episodes";
export const findAllBySeason = async (id: number): Promise<IEpisode[]> => {
  const [rows] = await db.raw(
    `SELECT e.id, e.season_id, e.title, e.episode_number, e.duration,
            e.created_at, e.updated_at
     FROM episodes e
     INNER JOIN seasons s ON s.id = e.season_id
     INNER JOIN contents c ON c.uuid = s.content_uuid
     WHERE e.season_id = ? AND c.is_active = 1 ORDER BY e.episode_number`,
    [id],
  );
  return rows as IEpisode[];
};
export const findById = async (
  id: number,
  includeInactive = false,
): Promise<IEpisode[]> => {
  const activeCondition = includeInactive ? "" : " AND c.is_active = 1";
  const [rows] = await db.raw(
    `SELECT e.id, e.season_id, e.title, e.episode_number, e.duration,
            e.created_at, e.updated_at
     FROM episodes e
     INNER JOIN seasons s ON s.id = e.season_id
     INNER JOIN contents c ON c.uuid = s.content_uuid
     WHERE e.id = ?${activeCondition}`,
    [id],
  );
  return rows as IEpisode[];
};
export const seasonExists = async (id: number): Promise<boolean> => {
  const [rows] = await db.raw(
    `SELECT s.id FROM seasons s INNER JOIN contents c ON c.uuid = s.content_uuid
     WHERE s.id = ? AND c.content_type = 'series'`,
    [id],
  );
  return (rows as unknown[]).length > 0;
};
export const insert = async (
  seasonId: number,
  data: IEpisodeBody,
): Promise<IEpisode[]> =>
  db.transaction(async (trx) => {
    const [rows] = await trx.raw(
      `SELECT s.id, c.content_type FROM seasons s INNER JOIN contents c ON c.uuid = s.content_uuid
     WHERE s.id = ? FOR UPDATE`,
      [seasonId],
    );
    const season = (rows as Array<{ id: number; content_type: string }>)[0];
    if (!season) throw new AppError("NOT_FOUND", "Season Not Found", 404);
    if (season.content_type !== "series")
      throw new AppError(
        "INVALID_CONTENT_TYPE",
        "Episodes can only belong to seasons of series content",
        400,
      );
    const [result] = await trx.raw(
      "INSERT INTO episodes (season_id, title, episode_number, duration) VALUES (?, ?, ?, ?)",
      [
        seasonId,
        data.title ?? null,
        data.episode_number as number,
        data.duration as number,
      ],
    );
    const id = (result as ResultSetHeader).insertId;
    const [created] = await trx.raw(`${select} WHERE id = ?`, [id]);
    return created as IEpisode[];
  });
export const update = async (
  id: number,
  data: IEpisodeBody,
): Promise<IEpisode[]> => {
  const assignments: string[] = [];
  const values: Array<string | number | null> = [];
  if (data.title !== undefined) {
    assignments.push("title = ?");
    values.push(data.title);
  }
  if (data.episode_number !== undefined) {
    assignments.push("episode_number = ?");
    values.push(data.episode_number);
  }
  if (data.duration !== undefined) {
    assignments.push("duration = ?");
    values.push(data.duration);
  }
  if (assignments.length)
    await db.raw(
      `UPDATE episodes SET ${assignments.join(", ")}, updated_at = NOW() WHERE id = ?`,
      [...values, id],
    );
  return findById(id, true);
};
export const deleteById = async (id: number): Promise<number> => {
  const [result] = await db.raw("DELETE FROM episodes WHERE id = ?", [id]);
  return (result as ResultSetHeader).affectedRows;
};
