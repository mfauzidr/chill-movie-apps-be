import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("email_verifications", (table) => {
    table.specificType("id", "INT NOT NULL AUTO_INCREMENT PRIMARY KEY");

    table.specificType("user_uuid", "CHAR(36)").notNullable();
    table.specificType("token_hash", "CHAR(64)").notNullable();
    table.timestamp("expires_at").notNullable();

    table
      .timestamp("created_at")
      .notNullable()
      .defaultTo(knex.raw("CURRENT_TIMESTAMP"));

    table.unique(["user_uuid"], "uq_email_verifications_user_uuid");
    table.unique(["token_hash"], "uq_email_verifications_token_hash");
    table
      .foreign("user_uuid", "fk_email_verifications_user_uuid")
      .references("uuid")
      .inTable("users")
      .onDelete("CASCADE");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("email_verifications");
}
