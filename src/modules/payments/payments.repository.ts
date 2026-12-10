import type { Knex } from "knex";
import db from "../../shared/config/knex";
import { IOrderStatus } from "../orders/orders.model";
import { IPayment, IPaymentStatus } from "./payments.model";

interface IPaymentStatusWithOrder {
  payment_status: IPaymentStatus;
  order_uuid: string;
  order_status: IOrderStatus;
}

const paymentSelect = `
  SELECT
    p.id,
    p.uuid,
    p.order_uuid,
    o.total_amount AS amount,
    p.payment_method,
    p.payment_code,
    p.status,
    p.expired_at,
    p.paid_at,
    p.created_at,
    p.updated_at
  FROM payments p
  INNER JOIN orders o ON o.uuid = p.order_uuid
`;

export const findAll = async (): Promise<IPayment[]> => {
  const [rows] = await db.raw(`${paymentSelect} ORDER BY p.created_at`);
  return rows as IPayment[];
};

export const findByUuid = async (
  uuid: string,
  trx?: Knex.Transaction,
): Promise<IPayment[]> => {
  const query = trx ?? db;
  const [rows] = await query.raw(`${paymentSelect} WHERE p.uuid = ?`, [uuid]);
  return rows as IPayment[];
};

export const findByOrderUuid = async (
  order_uuid: string,
): Promise<IPayment[]> => {
  const [rows] = await db.raw(`${paymentSelect} WHERE p.order_uuid = ?`, [
    order_uuid,
  ]);
  return rows as IPayment[];
};

export const insertForOrder = async (
  trx: Knex.Transaction,
  order_uuid: string,
  payment_method: string,
): Promise<void> => {
  await trx.raw(
    "INSERT INTO payments (order_uuid, payment_method) VALUES (?, ?)",
    [order_uuid, payment_method],
  );
};

export const findStatusWithOrderForUpdate = async (
  trx: Knex.Transaction,
  uuid: string,
): Promise<IPaymentStatusWithOrder | null> => {
  const [rows] = await trx.raw(
    `SELECT
      p.status AS payment_status,
      p.order_uuid,
      o.status AS order_status
    FROM payments p
    INNER JOIN orders o ON o.uuid = p.order_uuid
    WHERE p.uuid = ?
    FOR UPDATE`,
    [uuid],
  );
  return (rows as IPaymentStatusWithOrder[])[0] ?? null;
};

export const updateStatus = async (
  trx: Knex.Transaction,
  uuid: string,
  status: IPaymentStatus,
): Promise<void> => {
  await trx.raw(
    `UPDATE payments
     SET status = ?,
         paid_at = CASE
           WHEN ? = 'paid' AND paid_at IS NULL THEN NOW()
           ELSE paid_at
         END,
         expired_at = CASE
           WHEN ? = 'expired' AND expired_at IS NULL THEN NOW()
           ELSE expired_at
         END,
         updated_at = NOW()
     WHERE uuid = ?`,
    [status, status, status, uuid],
  );
};
