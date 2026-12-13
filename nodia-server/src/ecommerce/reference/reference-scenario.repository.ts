import type { EntityManager } from 'typeorm';
import {
  advanceReferenceScenario,
  initialReferenceScenario,
  replayReferenceScenario,
  type ReferenceScenario,
  type ReferenceScenarioCommand,
} from './reference-scenario.js';

export async function readReferenceScenario(
  manager: EntityManager, actorId: string,
): Promise<ReferenceScenario> {
  const [row]: ReferenceScenario[] = await manager.query(
    `SELECT kind, version::text AS version FROM ecommerce_reference_demo_scenarios
     WHERE actor_id=$1 ORDER BY version DESC LIMIT 1`,
    [actorId],
  );
  return row ?? { ...initialReferenceScenario };
}

export async function writeReferenceScenario(
  manager: EntityManager, actorId: string, requestKey: string, command: ReferenceScenarioCommand,
): Promise<ReferenceScenario> {
  // Serializes a new actor's first command too. The event is its own receipt.
  await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
    `ecommerce-reference-demo-scenario:${actorId}`,
  ]);
  const [receipt]: ReferenceScenario[] = await manager.query(
    `SELECT kind, version::text AS version FROM ecommerce_reference_demo_scenarios
     WHERE actor_id=$1 AND request_key=$2`,
    [actorId, requestKey],
  );
  if (receipt) return replayReferenceScenario(receipt, command);

  const current = await readReferenceScenario(manager, actorId);
  const next = advanceReferenceScenario(current.version, command);
  await manager.query(
    `INSERT INTO ecommerce_reference_demo_scenarios
       (actor_id, request_key, scope, kind, version) VALUES ($1,$2,'settings_demo',$3,$4)`,
    [actorId, requestKey, next.kind, next.version],
  );
  return next;
}
