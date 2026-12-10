import type { Knex } from "knex";
import { ResultSetHeader } from "mysql2";
import db from "../../shared/config/knex";
import { AppError } from "../../shared/helper/appError";
import {
  IContent,
  IContentCreateBody,
  IContentListOptions,
  IContentListResult,
  IContentUpdateBody,
  ContentSortField,
} from "./contents.model";

const contentSelect = `
  SELECT
    c.id,
    c.uuid,
    c.title,
    c.release_date,
    c.synopsis,
    c.age_rating,
    c.poster,
    c.banner,
    c.content_type,
    c.is_premium,
    c.is_active,
    c.created_at,
    c.updated_at,
    COALESCE((
      SELECT JSON_ARRAYAGG(JSON_OBJECT('id', g.id, 'name', g.name))
      FROM content_genres cg
      INNER JOIN genres g ON g.id = cg.genre_id
      WHERE cg.content_uuid = c.uuid
    ), JSON_ARRAY()) AS genres,
    COALESCE((
      SELECT JSON_ARRAYAGG(JSON_OBJECT('id', ca.id, 'name', ca.name))
      FROM content_casts cc
      INNER JOIN casts ca ON ca.id = cc.cast_id
      WHERE cc.content_uuid = c.uuid
    ), JSON_ARRAY()) AS casts,
    COALESCE((
      SELECT JSON_ARRAYAGG(JSON_OBJECT('id', p.id, 'name', p.name))
      FROM content_producers cp
      INNER JOIN producers p ON p.id = cp.producer_id
      WHERE cp.content_uuid = c.uuid
    ), JSON_ARRAY()) AS producers
  FROM contents c
`;

type RelationTable = "genres" | "casts" | "producers";
type JunctionTable = "content_genres" | "content_casts" | "content_producers";
type JunctionColumn = "genre_id" | "cast_id" | "producer_id";

const contentSortColumns: Record<ContentSortField, string> = {
  title: "c.title",
  release_date: "c.release_date",
  created_at: "c.created_at",
};

type ContentQueryValue = string | number | boolean;

const buildContentConditions = (options: IContentListOptions) => {
  const conditions = ["c.is_active = 1"];
  const values: ContentQueryValue[] = [];

  if (options.content_type !== undefined) {
    conditions.push("c.content_type = ?");
    values.push(options.content_type);
  }
  if (options.genre !== undefined) {
    conditions.push(`EXISTS (
      SELECT 1 FROM content_genres cg
      INNER JOIN genres g ON g.id = cg.genre_id
      WHERE cg.content_uuid = c.uuid AND g.name = ?
    )`);
    values.push(options.genre);
  }
  if (options.cast_id !== undefined) {
    conditions.push(`EXISTS (
      SELECT 1 FROM content_casts cc
      WHERE cc.content_uuid = c.uuid AND cc.cast_id = ?
    )`);
    values.push(options.cast_id);
  }
  if (options.producer_id !== undefined) {
    conditions.push(`EXISTS (
      SELECT 1 FROM content_producers cp
      WHERE cp.content_uuid = c.uuid AND cp.producer_id = ?
    )`);
    values.push(options.producer_id);
  }
  if (options.is_premium !== undefined) {
    conditions.push("c.is_premium = ?");
    values.push(options.is_premium);
  }
  if (options.search !== undefined) {
    conditions.push("c.title LIKE ? ESCAPE '!'");
    values.push(`%${options.search.replace(/[!%_]/g, "!$&")}%`);
  }

  return { whereClause: conditions.join(" AND "), values };
};

const readCount = async (query: string, values: ContentQueryValue[]) => {
  const [rows] = await db.raw(query, values);
  return Number((rows as Array<{ count: number | string }>)[0]?.count ?? 0);
};

export const findAll = async (
  options: IContentListOptions,
): Promise<IContentListResult> => {
  const filtered = buildContentConditions(options);
  const [total_count, filtered_count, result] = await Promise.all([
    readCount(
      "SELECT COUNT(*) AS count FROM contents c WHERE c.is_active = 1",
      [],
    ),
    readCount(
      `SELECT COUNT(*) AS count FROM contents c WHERE ${filtered.whereClause}`,
      filtered.values,
    ),
    db.raw(
      `${contentSelect} WHERE ${filtered.whereClause}
       ORDER BY ${options.sort_by ? contentSortColumns[options.sort_by] : "c.id"} ${options.sort_by ? options.sort_order.toUpperCase() : "ASC"}, c.id ASC
       LIMIT ? OFFSET ?`,
      [...filtered.values, options.limit, (options.page - 1) * options.limit],
    ),
  ]);
  const [rows] = result;

  return {
    records: rows as IContent[],
    total_count,
    filtered_count,
    current_page: options.page,
    per_page: options.limit,
    total_pages:
      filtered_count === 0 ? 0 : Math.ceil(filtered_count / options.limit),
  };
};

export const findByUuid = async (
  uuid: string,
  includeInactive = false,
): Promise<IContent[]> => {
  const activeCondition = includeInactive ? "" : " AND c.is_active = 1";
  const [rows] = await db.raw(
    `${contentSelect} WHERE c.uuid = ?${activeCondition}`,
    [uuid],
  );
  return rows as IContent[];
};

export const findExistingIds = async (
  table: RelationTable,
  ids: number[],
): Promise<number[]> => {
  if (ids.length === 0) return [];

  const placeholders = ids.map(() => "?").join(", ");
  const [rows] = await db.raw(
    `SELECT id FROM \`${table}\` WHERE id IN (${placeholders})`,
    ids,
  );
  return (rows as Array<{ id: number }>).map((row) => row.id);
};

const insertJunctionRows = async (
  trx: Knex.Transaction,
  table: JunctionTable,
  column: JunctionColumn,
  uuid: string,
  ids: number[],
): Promise<void> => {
  if (ids.length === 0) return;

  const placeholders = ids.map(() => "(?, ?)").join(", ");
  const bindings = ids.flatMap((id) => [uuid, id]);
  await trx.raw(
    `INSERT INTO \`${table}\` (content_uuid, \`${column}\`) VALUES ${placeholders}`,
    bindings,
  );
};

export const insertWithRelations = async (
  data: IContentCreateBody,
): Promise<IContent[]> => {
  return db.transaction(async (trx) => {
    const columns = [
      "title",
      "release_date",
      "synopsis",
      "age_rating",
      "poster",
      "banner",
      "content_type",
    ];
    const values: Array<string | boolean> = [
      data.title,
      data.release_date,
      data.synopsis,
      data.age_rating,
      data.poster,
      data.banner,
      data.content_type,
    ];

    if (data.is_premium !== undefined) {
      columns.push("is_premium");
      values.push(data.is_premium);
    }
    if (data.is_active !== undefined) {
      columns.push("is_active");
      values.push(data.is_active);
    }

    const placeholders = values.map(() => "?").join(", ");
    const [insertResult] = await trx.raw(
      `INSERT INTO contents 
      (${columns.map((column) => `\`${column}\``).join(", ")}) 
      VALUES (${placeholders})`,
      values,
    );

    const { insertId } = insertResult as ResultSetHeader;
    const [contentRows] = await trx.raw(
      "SELECT uuid FROM contents WHERE id = ?",
      [insertId],
    );
    const contentUuid = (contentRows as Array<{ uuid: string }>)[0]?.uuid;
    if (!contentUuid) {
      throw new Error("Created content UUID could not be retrieved");
    }

    const genres = data.genre_ids ?? [];
    const casts = data.cast_ids ?? [];
    const producers = data.producer_ids ?? [];

    await insertJunctionRows(
      trx,
      "content_genres",
      "genre_id",
      contentUuid,
      genres,
    );
    await insertJunctionRows(
      trx,
      "content_casts",
      "cast_id",
      contentUuid,
      casts,
    );
    await insertJunctionRows(
      trx,
      "content_producers",
      "producer_id",
      contentUuid,
      producers,
    );

    if (data.content_type === "movie") {
      await trx.raw(
        "INSERT INTO movies (content_uuid, duration) VALUES (?, ?)",
        [contentUuid, data.duration as number],
      );
    }

    const [rows] = await trx.raw(`${contentSelect} WHERE c.uuid = ?`, [
      contentUuid,
    ]);
    return rows as IContent[];
  });
};

export const update = async (
  uuid: string,
  data: IContentUpdateBody,
): Promise<IContent[]> => {
  const allowedColumns: (keyof IContentUpdateBody)[] = [
    "title",
    "release_date",
    "synopsis",
    "age_rating",
    "poster",
    "banner",
    "content_type",
    "is_premium",
  ];
  const columns: string[] = [];
  const values: Array<string | boolean> = [];

  for (const [key, value] of Object.entries(data)) {
    if (!allowedColumns.includes(key as keyof IContentUpdateBody)) continue;
    columns.push(`\`${key}\` = ?`);
    values.push(value as string | boolean);
  }

  if (columns.length === 0) return [];

  return db.transaction(async (trx) => {
    if (data.content_type !== undefined) {
      const [parentRows] = await trx.raw(
        "SELECT content_type FROM contents WHERE uuid = ? FOR UPDATE",
        [uuid],
      );
      const parent = (parentRows as Array<{ content_type: string }>)[0];
      if (!parent) return [];
      if (parent.content_type !== data.content_type) {
        const [dependentRows] = await trx.raw(
          `SELECT
            EXISTS(SELECT 1 FROM movies WHERE content_uuid = ?) AS has_movie,
            EXISTS(SELECT 1 FROM seasons WHERE content_uuid = ?) AS has_seasons`,
          [uuid, uuid],
        );
        const dependent = (
          dependentRows as Array<{ has_movie: number; has_seasons: number }>
        )[0];
        if (
          data.content_type === "movie" ||
          (data.content_type === "series" && dependent?.has_movie)
        ) {
          throw new AppError(
            "CONTENT_TYPE_CONFLICT",
            "Content type conflicts with existing subtype records",
            409,
          );
        }
      }
    }
    await trx.raw(
      `UPDATE contents SET ${columns.join(", ")}, updated_at = NOW() WHERE uuid = ?`,
      [...values, uuid],
    );
    const [rows] = await trx.raw(`${contentSelect} WHERE c.uuid = ?`, [uuid]);
    return rows as IContent[];
  });
};

export const setActive = async (
  uuid: string,
  isActive: boolean,
): Promise<IContent[]> => {
  await db.raw(
    "UPDATE contents SET is_active = ?, updated_at = NOW() WHERE uuid = ?",
    [isActive, uuid],
  );
  return findByUuid(uuid, true);
};
