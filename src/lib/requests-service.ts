import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { db, withTransaction } from './db';
import type { CreateRequestInput } from './schemas';
import type {
  RequestAction,
  RequestRecord,
  RequestStatus,
  User,
} from './types';
import {
  assertCanCreateRequest,
  validateTransition,
  WorkflowError,
} from './workflow';

interface RequestRow {
  id: string;
  title: string;
  description: string;
  status: RequestStatus;
  created_by: string;
  created_at: Date | string;
  updated_at: Date | string;
}

function mapRow(row: RequestRow): RequestRecord {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    createdBy: row.created_by,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}

async function ensureActorExists(client: PoolClient, actor: User): Promise<void> {
  await client.query(
    `INSERT INTO users (id, role)
     VALUES ($1, $2)
     ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role`,
    [actor.id, actor.role],
  );
}

export async function listRequests(
  status?: RequestStatus,
): Promise<RequestRecord[]> {
  const query = status
    ? `SELECT id, title, description, status, created_by, created_at, updated_at
       FROM requests
       WHERE status = $1
       ORDER BY created_at DESC`
    : `SELECT id, title, description, status, created_by, created_at, updated_at
       FROM requests
       ORDER BY created_at DESC`;

  const result = status
    ? await db.query<RequestRow>(query, [status])
    : await db.query<RequestRow>(query);

  return result.rows.map(mapRow);
}

export async function getRequestById(id: string): Promise<RequestRecord | null> {
  const result = await db.query<RequestRow>(
    `SELECT id, title, description, status, created_by, created_at, updated_at
     FROM requests
     WHERE id = $1`,
    [id],
  );

  const row = result.rows[0];
  return row ? mapRow(row) : null;
}

export async function createDraftRequest(
  input: CreateRequestInput,
  actor: User,
): Promise<RequestRecord> {
  assertCanCreateRequest(actor);

  const id = `req-${randomUUID().slice(0, 8)}`;

  return withTransaction(async (client) => {
    await ensureActorExists(client, actor);

    const result = await client.query<RequestRow>(
      `INSERT INTO requests (id, title, description, status, created_by)
       VALUES ($1, $2, $3, 'Draft', $4)
       RETURNING id, title, description, status, created_by, created_at, updated_at`,
      [id, input.title, input.description, actor.id],
    );

    return mapRow(result.rows[0]);
  });
}

export async function transitionRequest(
  id: string,
  action: RequestAction,
  actor: User,
): Promise<RequestRecord> {
  return withTransaction(async (client) => {
    await ensureActorExists(client, actor);

    const existingResult = await client.query<RequestRow>(
      `SELECT id, title, description, status, created_by, created_at, updated_at
       FROM requests
       WHERE id = $1
       FOR UPDATE`,
      [id],
    );

    const existing = existingResult.rows[0];
    if (!existing) {
      throw new WorkflowError('NOT_FOUND', `Request "${id}" not found.`, 404, {
        requestId: id,
      });
    }

    const current = mapRow(existing);
    const nextStatus = validateTransition(current, actor, action);

    const updatedResult = await client.query<RequestRow>(
      `UPDATE requests
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, title, description, status, created_by, created_at, updated_at`,
      [nextStatus, id],
    );

    return mapRow(updatedResult.rows[0]);
  });
}
