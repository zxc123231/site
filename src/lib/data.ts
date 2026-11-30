import { randomUUID } from "node:crypto";
import { db } from "./db";
import type {
  DashboardData,
  Entity,
  EntityRisk,
  EntityStatus,
  EntityType,
  FrameworkNode,
  Investigation,
  InvestigationData,
  InvestigationSummary,
  Note,
  Relation,
  RelationConfidence,
  SearchResults,
} from "./types";
import { safeJsonParse } from "./utils";

interface InvestigationRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  color: string;
  created_at: string;
  updated_at: string;
}

interface InvestigationSummaryRow extends InvestigationRow {
  note_count: number;
  entity_count: number;
  relation_count: number;
}

interface NoteRow {
  id: string;
  investigation_id: string;
  title: string;
  content: string;
  folder: string;
  pinned: number;
  created_at: string;
  updated_at: string;
}

interface EntityRow {
  id: string;
  investigation_id: string;
  type: string;
  name: string;
  aliases: string;
  description: string;
  status: string;
  risk: string;
  attributes: string;
  created_at: string;
  updated_at: string;
}

interface RelationRow {
  id: string;
  investigation_id: string;
  source_id: string;
  target_id: string;
  label: string;
  confidence: string;
  created_at: string;
}

function mapInvestigation(row: InvestigationRow): Investigation {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description,
    color: row.color,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSummary(row: InvestigationSummaryRow): InvestigationSummary {
  return {
    ...mapInvestigation(row),
    noteCount: Number(row.note_count ?? 0),
    entityCount: Number(row.entity_count ?? 0),
    relationCount: Number(row.relation_count ?? 0),
  };
}

function mapNote(row: NoteRow, entityIds: string[] = []): Note {
  return {
    id: row.id,
    investigationId: row.investigation_id,
    title: row.title,
    content: row.content,
    folder: row.folder,
    pinned: Boolean(row.pinned),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    entityIds,
  };
}

function mapEntity(row: EntityRow): Entity {
  return {
    id: row.id,
    investigationId: row.investigation_id,
    type: row.type as EntityType,
    name: row.name,
    aliases: safeJsonParse<string[]>(row.aliases, []),
    description: row.description,
    status: row.status as EntityStatus,
    risk: row.risk as EntityRisk,
    attributes: safeJsonParse<Record<string, string>>(row.attributes, {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRelation(row: RelationRow): Relation {
  return {
    id: row.id,
    investigationId: row.investigation_id,
    sourceId: row.source_id,
    targetId: row.target_id,
    label: row.label,
    confidence: row.confidence as RelationConfidence,
    createdAt: row.created_at,
  };
}

function transaction<T>(fn: () => T): T {
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function touchInvestigation(investigationId: string) {
  db.prepare("UPDATE investigations SET updated_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    investigationId,
  );
}

function getNoteEntityIds(noteId: string): string[] {
  const rows = db
    .prepare("SELECT entity_id FROM note_entities WHERE note_id = ?")
    .all(noteId) as Array<{ entity_id: string }>;
  return rows.map((row) => row.entity_id);
}

export function getInvestigationSummaries(userId: string): InvestigationSummary[] {
  const rows = db
    .prepare(
      `SELECT i.*,
        (SELECT COUNT(*) FROM notes n WHERE n.investigation_id = i.id) AS note_count,
        (SELECT COUNT(*) FROM entities e WHERE e.investigation_id = i.id) AS entity_count,
        (SELECT COUNT(*) FROM relations r WHERE r.investigation_id = i.id) AS relation_count
       FROM investigations i
       WHERE i.user_id = ?
       ORDER BY i.updated_at DESC`,
    )
    .all(userId) as unknown as InvestigationSummaryRow[];
  return rows.map(mapSummary);
}

export function getSidebarInvestigations(userId: string) {
  const rows = db
    .prepare(
      "SELECT id, name, color FROM investigations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30",
    )
    .all(userId) as Array<{ id: string; name: string; color: string }>;
  return rows.map((row) => ({ id: row.id, name: row.name, color: row.color }));
}

export function getInvestigationForUser(
  userId: string,
  investigationId: string,
): Investigation | null {
  const row = db
    .prepare("SELECT * FROM investigations WHERE id = ? AND user_id = ?")
    .get(investigationId, userId) as InvestigationRow | undefined;
  return row ? mapInvestigation(row) : null;
}

export function getInvestigationData(
  userId: string,
  investigationId: string,
): InvestigationData | null {
  const investigation = getInvestigationForUser(userId, investigationId);
  if (!investigation) return null;

  const noteRows = db
    .prepare(
      "SELECT * FROM notes WHERE investigation_id = ? ORDER BY pinned DESC, updated_at DESC",
    )
    .all(investigationId) as unknown as NoteRow[];

  const linkRows = db
    .prepare(
      `SELECT ne.note_id, ne.entity_id
       FROM note_entities ne
       JOIN notes n ON n.id = ne.note_id
       WHERE n.investigation_id = ?`,
    )
    .all(investigationId) as Array<{ note_id: string; entity_id: string }>;

  const linksByNote = new Map<string, string[]>();
  for (const link of linkRows) {
    const list = linksByNote.get(link.note_id) ?? [];
    list.push(link.entity_id);
    linksByNote.set(link.note_id, list);
  }

  const entityRows = db
    .prepare(
      "SELECT * FROM entities WHERE investigation_id = ? ORDER BY name COLLATE NOCASE",
    )
    .all(investigationId) as unknown as EntityRow[];

  const relationRows = db
    .prepare("SELECT * FROM relations WHERE investigation_id = ? ORDER BY created_at DESC")
    .all(investigationId) as unknown as RelationRow[];

  return {
    investigation,
    notes: noteRows.map((row) => mapNote(row, linksByNote.get(row.id) ?? [])),
    entities: entityRows.map(mapEntity),
    relations: relationRows.map(mapRelation),
  };
}

export function getDashboardData(userId: string): DashboardData {
  const investigations = getInvestigationSummaries(userId);
  const recentNotes = db
    .prepare(
      `SELECT n.id, n.title, n.investigation_id, n.updated_at, i.name AS investigation_name
       FROM notes n
       JOIN investigations i ON i.id = n.investigation_id
       WHERE i.user_id = ?
       ORDER BY n.updated_at DESC
       LIMIT 6`,
    )
    .all(userId) as Array<{
    id: string;
    title: string;
    investigation_id: string;
    updated_at: string;
    investigation_name: string;
  }>;

  const highRisk = db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM entities e
       JOIN investigations i ON i.id = e.investigation_id
       WHERE i.user_id = ? AND e.risk = 'high'`,
    )
    .get(userId) as { count: number } | undefined;

  return {
    investigations,
    recentNotes: recentNotes.map((row) => ({
      id: row.id,
      title: row.title,
      investigationId: row.investigation_id,
      updatedAt: row.updated_at,
      investigationName: row.investigation_name,
    })),
    totals: {
      investigations: investigations.length,
      notes: investigations.reduce((sum, item) => sum + item.noteCount, 0),
      entities: investigations.reduce((sum, item) => sum + item.entityCount, 0),
      highRisk: Number(highRisk?.count ?? 0),
    },
  };
}

export function createInvestigation(
  userId: string,
  name: string,
  description = "",
  color = "#a78bfa",
): Investigation {
  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO investigations (id, user_id, name, description, color, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, name.trim(), description.trim(), color, now, now);
  return getInvestigationForUser(userId, id)!;
}

export function updateInvestigation(
  userId: string,
  investigationId: string,
  patch: { name?: string; description?: string; color?: string },
): Investigation | null {
  const current = getInvestigationForUser(userId, investigationId);
  if (!current) return null;

  const fields: string[] = [];
  const values: Array<string> = [];
  if (patch.name !== undefined) {
    fields.push("name = ?");
    values.push(patch.name.trim());
  }
  if (patch.description !== undefined) {
    fields.push("description = ?");
    values.push(patch.description.trim());
  }
  if (patch.color !== undefined) {
    fields.push("color = ?");
    values.push(patch.color);
  }
  if (fields.length === 0) return current;

  fields.push("updated_at = ?");
  values.push(new Date().toISOString());
  db.prepare(`UPDATE investigations SET ${fields.join(", ")} WHERE id = ? AND user_id = ?`).run(
    ...values,
    investigationId,
    userId,
  );
  return getInvestigationForUser(userId, investigationId);
}

export function deleteInvestigation(userId: string, investigationId: string): boolean {
  const result = db
    .prepare("DELETE FROM investigations WHERE id = ? AND user_id = ?")
    .run(investigationId, userId);
  return Number(result.changes) > 0;
}

export function getNoteForUser(userId: string, noteId: string): Note | null {
  const row = db
    .prepare(
      `SELECT n.* FROM notes n
       JOIN investigations i ON i.id = n.investigation_id
       WHERE n.id = ? AND i.user_id = ?`,
    )
    .get(noteId, userId) as NoteRow | undefined;
  return row ? mapNote(row, getNoteEntityIds(row.id)) : null;
}

export function createNote(
  userId: string,
  investigationId: string,
  input: { title?: string; content?: string; folder?: string } = {},
): Note | null {
  if (!getInvestigationForUser(userId, investigationId)) return null;
  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO notes (id, investigation_id, title, content, folder, pinned, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
  ).run(
    id,
    investigationId,
    input.title?.trim() || "Новая заметка",
    input.content ?? "",
    input.folder?.trim() || "Без папки",
    now,
    now,
  );
  touchInvestigation(investigationId);
  return getNoteForUser(userId, id);
}

export interface NotePatch {
  title?: string;
  content?: string;
  folder?: string;
  pinned?: boolean;
  entityIds?: string[];
}

export function updateNote(
  userId: string,
  noteId: string,
  patch: NotePatch,
): Note | null {
  const existing = getNoteForUser(userId, noteId);
  if (!existing) return null;

  transaction(() => {
    const fields: string[] = [];
    const values: Array<string | number> = [];
    if (patch.title !== undefined) {
      fields.push("title = ?");
      values.push(patch.title.trim() || "Без названия");
    }
    if (patch.content !== undefined) {
      fields.push("content = ?");
      values.push(patch.content);
    }
    if (patch.folder !== undefined) {
      fields.push("folder = ?");
      values.push(patch.folder.trim() || "Без папки");
    }
    if (patch.pinned !== undefined) {
      fields.push("pinned = ?");
      values.push(patch.pinned ? 1 : 0);
    }

    if (fields.length > 0) {
      fields.push("updated_at = ?");
      values.push(new Date().toISOString());
      db.prepare(`UPDATE notes SET ${fields.join(", ")} WHERE id = ?`).run(
        ...values,
        noteId,
      );
    }

    if (patch.entityIds !== undefined) {
      const entityIds = [...new Set(patch.entityIds)];
      if (entityIds.length > 0) {
        const placeholders = entityIds.map(() => "?").join(", ");
        const valid = db
          .prepare(
            `SELECT id FROM entities WHERE investigation_id = ? AND id IN (${placeholders})`,
          )
          .all(existing.investigationId, ...entityIds) as Array<{ id: string }>;
        if (valid.length !== entityIds.length) {
          throw new Error("INVALID_ENTITY_LINK");
        }
      }
      db.prepare("DELETE FROM note_entities WHERE note_id = ?").run(noteId);
      const insert = db.prepare(
        "INSERT INTO note_entities (note_id, entity_id) VALUES (?, ?)",
      );
      for (const entityId of entityIds) insert.run(noteId, entityId);
    }

    touchInvestigation(existing.investigationId);
  });

  return getNoteForUser(userId, noteId);
}

export function deleteNote(userId: string, noteId: string): boolean {
  const note = getNoteForUser(userId, noteId);
  if (!note) return false;
  db.prepare("DELETE FROM notes WHERE id = ?").run(noteId);
  touchInvestigation(note.investigationId);
  return true;
}

export function getEntityForUser(userId: string, entityId: string): Entity | null {
  const row = db
    .prepare(
      `SELECT e.* FROM entities e
       JOIN investigations i ON i.id = e.investigation_id
       WHERE e.id = ? AND i.user_id = ?`,
    )
    .get(entityId, userId) as EntityRow | undefined;
  return row ? mapEntity(row) : null;
}

export interface EntityInput {
  type: EntityType;
  name: string;
  aliases?: string[];
  description?: string;
  status?: EntityStatus;
  risk?: EntityRisk;
  attributes?: Record<string, string>;
  noteId?: string;
}

export function createEntity(
  userId: string,
  investigationId: string,
  input: EntityInput,
): Entity | null {
  if (!getInvestigationForUser(userId, investigationId)) return null;
  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO entities
      (id, investigation_id, type, name, aliases, description, status, risk, attributes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    investigationId,
    input.type,
    input.name.trim(),
    JSON.stringify(input.aliases ?? []),
    input.description?.trim() ?? "",
    input.status ?? "unverified",
    input.risk ?? "low",
    JSON.stringify(input.attributes ?? {}),
    now,
    now,
  );

  if (input.noteId) {
    const note = getNoteForUser(userId, input.noteId);
    if (note && note.investigationId === investigationId) {
      db.prepare("INSERT OR IGNORE INTO note_entities (note_id, entity_id) VALUES (?, ?)").run(
        input.noteId,
        id,
      );
    }
  }

  touchInvestigation(investigationId);
  return getEntityForUser(userId, id);
}

export interface EntityPatch {
  type?: EntityType;
  name?: string;
  aliases?: string[];
  description?: string;
  status?: EntityStatus;
  risk?: EntityRisk;
  attributes?: Record<string, string>;
}

export function updateEntity(
  userId: string,
  entityId: string,
  patch: EntityPatch,
): Entity | null {
  const existing = getEntityForUser(userId, entityId);
  if (!existing) return null;

  const fields: string[] = [];
  const values: Array<string> = [];
  if (patch.type !== undefined) {
    fields.push("type = ?");
    values.push(patch.type);
  }
  if (patch.name !== undefined) {
    fields.push("name = ?");
    values.push(patch.name.trim());
  }
  if (patch.aliases !== undefined) {
    fields.push("aliases = ?");
    values.push(JSON.stringify(patch.aliases));
  }
  if (patch.description !== undefined) {
    fields.push("description = ?");
    values.push(patch.description.trim());
  }
  if (patch.status !== undefined) {
    fields.push("status = ?");
    values.push(patch.status);
  }
  if (patch.risk !== undefined) {
    fields.push("risk = ?");
    values.push(patch.risk);
  }
  if (patch.attributes !== undefined) {
    fields.push("attributes = ?");
    values.push(JSON.stringify(patch.attributes));
  }
  if (fields.length === 0) return existing;

  fields.push("updated_at = ?");
  values.push(new Date().toISOString());
  db.prepare(`UPDATE entities SET ${fields.join(", ")} WHERE id = ?`).run(...values, entityId);
  touchInvestigation(existing.investigationId);
  return getEntityForUser(userId, entityId);
}

export function deleteEntity(userId: string, entityId: string): boolean {
  const entity = getEntityForUser(userId, entityId);
  if (!entity) return false;
  db.prepare("DELETE FROM entities WHERE id = ?").run(entityId);
  touchInvestigation(entity.investigationId);
  return true;
}

export function createRelation(
  userId: string,
  input: {
    investigationId: string;
    sourceId: string;
    targetId: string;
    label: string;
    confidence?: RelationConfidence;
  },
): Relation | null {
  const investigation = getInvestigationForUser(userId, input.investigationId);
  if (!investigation) return null;
  if (input.sourceId === input.targetId) return null;

  const entities = db
    .prepare(
      "SELECT id FROM entities WHERE investigation_id = ? AND id IN (?, ?)",
    )
    .all(input.investigationId, input.sourceId, input.targetId) as Array<{ id: string }>;
  if (entities.length !== 2) return null;

  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO relations (id, investigation_id, source_id, target_id, label, confidence, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.investigationId,
    input.sourceId,
    input.targetId,
    input.label.trim(),
    input.confidence ?? "medium",
    now,
  );
  touchInvestigation(input.investigationId);
  const row = db.prepare("SELECT * FROM relations WHERE id = ?").get(id) as unknown as RelationRow;
  return mapRelation(row);
}

export function deleteRelation(userId: string, relationId: string): boolean {
  const row = db
    .prepare(
      `SELECT r.* FROM relations r
       JOIN investigations i ON i.id = r.investigation_id
       WHERE r.id = ? AND i.user_id = ?`,
    )
    .get(relationId, userId) as RelationRow | undefined;
  if (!row) return false;
  db.prepare("DELETE FROM relations WHERE id = ?").run(relationId);
  touchInvestigation(row.investigation_id);
  return true;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export function searchAll(userId: string, query: string): SearchResults {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { investigations: [], notes: [], entities: [] };
  }
  const pattern = `%${escapeLike(trimmed)}%`;

  const investigations = db
    .prepare(
      `SELECT id, name, description FROM investigations
       WHERE user_id = ? AND (name LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')
       ORDER BY updated_at DESC LIMIT 6`,
    )
    .all(userId, pattern, pattern) as SearchResults["investigations"];

  const notes = db
    .prepare(
      `SELECT n.id, n.title, n.investigation_id AS investigationId, i.name AS investigationName
       FROM notes n
       JOIN investigations i ON i.id = n.investigation_id
       WHERE i.user_id = ? AND (n.title LIKE ? ESCAPE '\\' OR n.content LIKE ? ESCAPE '\\')
       ORDER BY n.updated_at DESC LIMIT 8`,
    )
    .all(userId, pattern, pattern) as SearchResults["notes"];

  const entities = db
    .prepare(
      `SELECT e.id, e.name, e.type, e.investigation_id AS investigationId, i.name AS investigationName
       FROM entities e
       JOIN investigations i ON i.id = e.investigation_id
       WHERE i.user_id = ? AND (e.name LIKE ? ESCAPE '\\' OR e.aliases LIKE ? ESCAPE '\\' OR e.description LIKE ? ESCAPE '\\')
       ORDER BY e.updated_at DESC LIMIT 8`,
    )
    .all(userId, pattern, pattern, pattern) as SearchResults["entities"];

  return { investigations, notes, entities };
}

export function createStarterWorkspace(userId: string): string {
  const investigation = createInvestigation(
    userId,
    "Моя первая проверка",
    "Черновик исследования. Замените примеры на свои данные и зафиксируйте источники.",
    "#a3e635",
  );

  createNote(userId, investigation.id, {
    title: "С чего начать",
    folder: "00 · Старт",
    content: `# Добро пожаловать в DrosGraph

Это ваше рабочее пространство для OSINT-исследований. Всё, что нужно, — в одном месте.

## Быстрый старт
1. Создайте заметку под каждый факт или гипотезу.
2. Добавьте сущности: домены, людей, организации, IP, email.
3. Свяжите заметки с сущностями — они появятся в графе.
4. Проверьте домен через встроенный RDAP/DNS-инструмент.
5. Соблюдайте [[Методология и этика|методологию]] и фиксируйте дату среза.

## Полезные приёмы
- \`[[Название заметки]]\` — ссылка на другую заметку.
- \`#тег\` — быстрый тег для фильтрации.
- Кнопка **Извлечь IOC** в панели заметки найдёт домены, IP и email в тексте.
- \`Ctrl + K\` — глобальный поиск.

> Только открытые источники. Только законные методы.`,
  });

  createNote(userId, investigation.id, {
    title: "Методология и этика",
    folder: "00 · Старт",
    content: `# Методология и этика

## Принципы
1. **Легальность** — работаем только с публичными источниками и соблюдаем ToS площадок.
2. **Минимальность** — собираем только данные, необходимые для задачи.
3. **Проверяемость** — у каждого факта есть источник и дата среза.
4. **Разделение** — отделяем наблюдение, вывод и гипотезу.
5. **Безопасность** — не взаимодействуем с подозрительной инфраструктурой.

## Запрещено
- Использовать слитые базы и закрытые данные.
- Применять социальную инженерию, доксинг, преследование.
- Обходить авторизацию и нарушать частные границы.
- Публиковать персональные данные без законного основания.

## Формат записи
\`\`\`
Факт:
Источник:
Дата среза:
Уверенность: низкая / средняя / высокая
\`\`\``,
  });

  return investigation.id;
}

export function getFrameworkTree(
  userId: string,
  investigationId: string,
): FrameworkNode | null {
  if (!getInvestigationForUser(userId, investigationId)) return null;
  const row = db
    .prepare("SELECT data FROM frameworks WHERE investigation_id = ?")
    .get(investigationId) as { data: string } | undefined;
  if (!row) return null;
  return safeJsonParse<FrameworkNode | null>(row.data, null);
}

export function saveFrameworkTree(
  userId: string,
  investigationId: string,
  tree: FrameworkNode,
): boolean {
  if (!getInvestigationForUser(userId, investigationId)) return false;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO frameworks (investigation_id, data, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(investigation_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
  ).run(investigationId, JSON.stringify(tree), now);
  touchInvestigation(investigationId);
  return true;
}
