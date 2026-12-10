import type { Knex } from "knex";
import db from "../../shared/config/knex";
import { AppError } from "../../shared/helper/appError";
import { IMovie, IMovieUpdateBody } from "./movies.model";

const select = `SELECT m.content_uuid, m.duration, m.created_at, m.updated_at
  FROM movies m INNER JOIN contents c ON c.uuid = m.content_uuid`;

export const findAll = async (): Promise<IMovie[]> => {
  const [rows] = await db.raw(`${select} WHERE c.is_active = 1 ORDER BY m.id`);
  return rows as IMovie[];
};

export const findByContentUuid = async (
  contentUuid: string,
  trx: Knex.Transaction | typeof db = db,
  includeInactive = false,
): Promise<IMovie[]> => {
  const activeCondition = includeInactive ? "" : " AND c.is_active = 1";
  const [rows] = await trx.raw(
    `${select} WHERE m.content_uuid = ? AND c.content_type = 'movie'${activeCondition}`,
    [contentUuid],
  );
  return rows as IMovie[];
};

export const update = async (
  contentUuid: string,
  data: IMovieUpdateBody,
): Promise<IMovie[]> =>
  db.transaction(async (trx) => {
    const [rows] = await trx.raw(
      `SELECT c.content_type, m.content_uuid FROM contents c
       LEFT JOIN movies m ON m.content_uuid = c.uuid WHERE c.uuid = ? FOR UPDATE`,
      [contentUuid],
    );
    const current = (
      rows as Array<{ content_type: string; content_uuid: string | null }>
    )[0];
    if (!current || current.content_type !== "movie" || !current.content_uuid)
      return [];
    await trx.raw(
      "UPDATE movies SET duration = ?, updated_at = NOW() WHERE content_uuid = ?",
      [data.duration, contentUuid],
    );
    return findByContentUuid(contentUuid, trx, true);
  });
