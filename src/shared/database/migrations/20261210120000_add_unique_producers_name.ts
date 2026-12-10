import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable("producers", (table) => {
    table.unique(["name"], "uq_producers_name");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("producers", (table) => {
    table.dropUnique(["name"], "uq_producers_name");
  });
}
