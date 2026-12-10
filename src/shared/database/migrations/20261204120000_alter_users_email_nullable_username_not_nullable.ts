import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable("users", (table) => {
    table.string("email", 255).nullable().alter();
    table.string("username", 50).notNullable().alter();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("users", (table) => {
    table.string("email", 255).notNullable().alter();
    table.string("username", 50).nullable().alter();
  });
}
