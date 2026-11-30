import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { hashPassword } from "./password";

const DAY = 24 * 60 * 60 * 1000;

export const DEMO_EMAIL = "demo@drosgraph.local";
export const DEMO_PASSWORD = "demo12345";

function iso(date: Date): string {
  return date.toISOString();
}

function daysFromNow(days: number): string {
  return iso(new Date(Date.now() + days * DAY));
}

function daysAgo(days: number): string {
  return iso(new Date(Date.now() - days * DAY));
}

interface SeedEntity {
  type: string;
  name: string;
  aliases?: string[];
  description: string;
  status: string;
  risk: string;
  attributes: Record<string, string>;
}

interface SeedNote {
  title: string;
  folder: string;
  content: string;
  pinned?: boolean;
  entities: string[];
}

export function seedDemoData(db: DatabaseSync) {
  if (process.env.DEMO_MODE === "false") return;

  const userCount = db.prepare("SELECT COUNT(*) AS count FROM users").get() as
    | { count: number }
    | undefined;
  if (userCount && Number(userCount.count) > 0) return;

  const now = new Date();
  const userId = randomUUID();
  const investigationId = randomUUID();

  db.prepare(
    `INSERT INTO users (id, email, password_hash, name, created_at, accepted_terms_at, accepted_ethics_at, email_verified)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
  ).run(
    userId,
    DEMO_EMAIL,
    hashPassword(DEMO_PASSWORD),
    "Демо-аналитик",
    iso(now),
    iso(now),
    iso(now),
  );

  db.prepare(
    `INSERT INTO subscriptions
      (id, user_id, plan_id, status, interval, provider, current_period_start, current_period_end, cancel_at_period_end, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
  ).run(
    randomUUID(),
    userId,
    "analyst",
    "active",
    "year",
    "manual",
    iso(now),
    daysFromNow(365),
    iso(now),
    iso(now),
  );

  db.prepare(
    `INSERT INTO investigations (id, user_id, name, description, color, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    investigationId,
    userId,
    "Операция «Меридиан»",
    "Проверка контрагента Northwind Logistics Ltd перед заключением договора. Фокус: бенефициары, инфраструктура, публичные связи.",
    "#a78bfa",
    daysAgo(18),
    daysAgo(0),
  );

  const entities: Record<string, SeedEntity> = {
    org: {
      type: "organization",
      name: "Northwind Logistics Ltd",
      aliases: ["Northwind Logistics", "NW Logistics"],
      description:
        "Логистическая компания, заявленная как контрагент. Регистрация на Кипре, публичный сайт и коммерческие предложения.",
      status: "confirmed",
      risk: "medium",
      attributes: {
        Юрисдикция: "Кипр",
        "Регистрационный номер": "HE 418203",
        Сайт: "northwind-logistics.example",
        Сотрудников: "40–60",
      },
    },
    domain: {
      type: "domain",
      name: "northwind-logistics.example",
      description:
        "Основной домен компании. Зарегистрирован в 2021 году, NS обслуживает сторонний провайдер.",
      status: "confirmed",
      risk: "medium",
      attributes: {
        RDAP: "https://rdap.org/domain/northwind-logistics.example",
        Создан: "2021-04-12",
        Регистратор: "Namecheap",
        NS: "ns1.dnsowl.com, ns2.dnsowl.com",
        "A-запись": "203.0.113.42",
      },
    },
    person: {
      type: "person",
      name: "Алексей Воронов",
      aliases: ["A. Voronov", "alexey.v"],
      description:
        "Заявленный директор Northwind Logistics. Должность не подтверждена независимым реестровым источником.",
      status: "unverified",
      risk: "high",
      attributes: {
        Роль: "Директор",
        Гражданство: "не подтверждено",
        Профиль: "linkedin.com/in/example-voronov",
      },
    },
    email: {
      type: "email",
      name: "marina.k@northwind-logistics.example",
      aliases: ["Marina K."],
      description:
        "Публичный рабочий адрес из коммерческих материалов. Связь с директором предположительная.",
      status: "unverified",
      risk: "medium",
      attributes: {
        Встречается: "коммерческие предложения",
        "Проверка утечек": "не выполнялась",
      },
    },
    username: {
      type: "username",
      name: "@northwind_ops",
      aliases: ["northwind_ops"],
      description:
        "Публичный Telegram-канал операционных новостей компании.",
      status: "unverified",
      risk: "medium",
      attributes: {
        Платформа: "Telegram",
        Ссылка: "https://t.me/northwind_ops",
        Описание: "новости операций и вакансии",
      },
    },
    ip: {
      type: "ip",
      name: "203.0.113.42",
      description:
        "A-запись основного домена. Адрес из документационного диапазона TEST-NET-3 — используется в демонстрационных данных.",
      status: "confirmed",
      risk: "low",
      attributes: {
        ASN: "AS64500 (пример)",
        Страна: "Кипр",
        Хостинг: "пример хостинга",
      },
    },
    location: {
      type: "location",
      name: "Лимассол, Кипр",
      description: "География регистрации и публичных упоминаний компании.",
      status: "confirmed",
      risk: "low",
      attributes: {
        Регион: "Лимассол",
        Координаты: "34.7071, 33.0226",
      },
    },
    source: {
      type: "source",
      name: "Реестр компаний Кипра",
      aliases: ["companies.gov.cy"],
      description:
        "Официальный публичный реестр. Первичный источник для проверки регистрационных данных.",
      status: "confirmed",
      risk: "high",
      attributes: {
        URL: "https://www.companies.gov.cy/",
        Тип: "официальный реестр",
        Доступ: "публичный поиск",
      },
    },
    holding: {
      type: "organization",
      name: "Northwind Holding Limited",
      description:
        "Предполагаемая материнская структура. Связь основана на косвенных публичных упоминаниях, требует подтверждения.",
      status: "unverified",
      risk: "medium",
      attributes: {
        Связь: "предполагаемый холдинг",
        Источник: "косвенные данные",
      },
    },
  };

  const entityIds: Record<string, string> = {};
  const insertEntity = db.prepare(
    `INSERT INTO entities
      (id, investigation_id, type, name, aliases, description, status, risk, attributes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  for (const [key, entity] of Object.entries(entities)) {
    const id = randomUUID();
    entityIds[key] = id;
    insertEntity.run(
      id,
      investigationId,
      entity.type,
      entity.name,
      JSON.stringify(entity.aliases ?? []),
      entity.description,
      entity.status,
      entity.risk,
      JSON.stringify(entity.attributes),
      daysAgo(12),
      daysAgo(1),
    );
  }

  const notes: SeedNote[] = [
    {
      title: "Брифинг по контрагенту",
      folder: "01 · Брифинг",
      pinned: true,
      entities: ["org", "person", "holding", "source"],
      content: `# Брифинг по контрагенту

**Объект:** Northwind Logistics Ltd
**Цель:** проверка перед заключением договора на логистическое обслуживание.
**Статус:** первичная проверка завершена, требуется верификация бенефициара.

## Ключевые выводы
- Компания зарегистрирована на Кипре, домен создан в 2021 году.
- Публичные контакты совпадают с [[Домен и инфраструктура|доменом]] и [[Связанные лица|профилем директора]].
- Обнаружена предположительная связь с [[Northwind Holding Limited]] — требует подтверждения.
- Высокий риск по персоне [[Алексей Воронов]]: должность заявлена, но не подтверждена независимым источником.

## Следующие шаги
- [ ] Запросить выписку из реестра
- [ ] Проверить историю домена
- [ ] Сверить email-адреса с публичными источниками
- [x] Зафиксировать источники

#контрагент #due-diligence #приоритет`,
    },
    {
      title: "Домен и инфраструктура",
      folder: "02 · Инфраструктура",
      entities: ["domain", "ip", "org"],
      content: `# Домен и инфраструктура

- **Домен:** northwind-logistics.example
- **A-запись:** 203.0.113.42
- **NS:** ns1.dnsowl.com, ns2.dnsowl.com
- **Регистратор:** Namecheap
- **Дата регистрации:** 12.04.2021
- **Почтовый домен:** MX указывает на сторонний провайдер.

Связанные сущности: [[Northwind Logistics Ltd]], [[203.0.113.42]], [[Реестр компаний Кипра]].

> Проверка RDAP подтверждает регистрационные данные на момент среза. История WHOIS требует отдельного источника.

#инфраструктура #домен`,
    },
    {
      title: "Связанные лица",
      folder: "03 · Люди и связи",
      entities: ["person", "email", "username", "location", "org"],
      content: `# Связанные лица

## Алексей Воронов
Заявленная должность — директор. Публичный профиль содержит упоминание Northwind, но не подтверждает полномочия.

- Email: marina.k@northwind-logistics.example
- Telegram: @northwind_ops
- География: Лимассол, Кипр

## Marina K.
Публичный адрес используется в коммерческих предложениях. Связь с директором — предположительная.

#персоны #связи`,
    },
    {
      title: "Хронология",
      folder: "04 · Таймлайн",
      entities: ["org", "domain"],
      content: `# Хронология

- **12.04.2021** — регистрация домена northwind-logistics.example.
- **2022** — публикация первых коммерческих материалов.
- **2023** — смена NS-серверов (по кэшу публичных источников).
- **2024** — упоминание в отраслевом каталоге.
- **2026** — текущая проверка контрагента.

_Даты, помеченные как «по кэшу», требуют повторной проверки._`,
    },
    {
      title: "Источники",
      folder: "05 · Источники",
      entities: ["source", "domain", "holding"],
      content: `# Источники

1. Реестр компаний Кипра — публичный поиск: https://www.companies.gov.cy/
2. RDAP по домену: https://rdap.org/domain/northwind-logistics.example
3. Публичный профиль: https://www.linkedin.com/in/example-voronov
4. Кэш поисковой выдачи (дата среза: 2026-11-20)
5. Отраслевой каталог: https://example.org/logistics-catalog

**Правило:** каждый факт в заметке должен иметь источник и дату среза.

#источники #методология`,
    },
    {
      title: "Методология проверки",
      folder: "06 · Методология",
      entities: [],
      content: `# Методология проверки контрагента

1. **Идентификация** — реестровые данные, домен, публичные профили.
2. **Связи** — совпадение контактов, инфраструктуры, упоминаний.
3. **Верификация** — минимум два независимых источника на факт.
4. **Оценка риска** — репутационные, санкционные и инфраструктурные сигналы.
5. **Фиксация** — дата среза и ссылка на источник.

> Используем только открытые источники и законные методы. Не применяем социальную инженерию, не работаем со слитыми базами, не нарушаем ToS площадок.

#методология #этика`,
    },
  ];

  const noteIds: Record<string, string> = {};
  const insertNote = db.prepare(
    `INSERT INTO notes (id, investigation_id, title, content, folder, pinned, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const linkNoteEntity = db.prepare(
    "INSERT INTO note_entities (note_id, entity_id) VALUES (?, ?)",
  );

  notes.forEach((note, index) => {
    const id = randomUUID();
    noteIds[note.title] = id;
    insertNote.run(
      id,
      investigationId,
      note.title,
      note.content,
      note.folder,
      note.pinned ? 1 : 0,
      daysAgo(14 - index),
      daysAgo(index === 0 ? 0 : index),
    );
    for (const entityKey of note.entities) {
      linkNoteEntity.run(id, entityIds[entityKey]);
    }
  });

  const insertRelation = db.prepare(
    `INSERT INTO relations (id, investigation_id, source_id, target_id, label, confidence, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const relations: Array<[string, string, string, string]> = [
    ["person", "org", "директор", "high"],
    ["domain", "org", "принадлежит", "medium"],
    ["email", "person", "рабочий контакт", "medium"],
    ["username", "org", "публичный канал", "medium"],
    ["ip", "domain", "A-запись", "high"],
    ["holding", "org", "предполагаемый холдинг", "low"],
    ["location", "person", "география", "low"],
  ];
  for (const [source, target, label, confidence] of relations) {
    insertRelation.run(
      randomUUID(),
      investigationId,
      entityIds[source],
      entityIds[target],
      label,
      confidence,
      daysAgo(5),
    );
  }

  // Второе исследование — демонстрация мониторинга бренда.
  const brandId = randomUUID();
  db.prepare(
    `INSERT INTO investigations (id, user_id, name, description, color, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    brandId,
    userId,
    "Мониторинг бренда",
    "Отслеживание фишинговых доменов и упоминаний бренда в открытых источниках.",
    "#22d3ee",
    daysAgo(7),
    daysAgo(2),
  );

  const brandEntities: Record<string, SeedEntity> = {
    org: {
      type: "organization",
      name: "Northwind Logistics Ltd",
      description: "Защищаемый бренд. Официальный домен — northwind-logistics.example.",
      status: "confirmed",
      risk: "medium",
      attributes: { Бренд: "Northwind", Официальный_домен: "northwind-logistics.example" },
    },
    lookalike: {
      type: "domain",
      name: "nordwind-logistics.example",
      description:
        "Домен-двойник с заменой буквы. Содержит копию корпоративной страницы входа.",
      status: "unverified",
      risk: "high",
      attributes: {
        Похожесть: "lookalike, одна буква",
        Зарегистрирован: "2026-11-02",
        Регистратор: "пример регистратора",
        Статус: "требует блокировки",
      },
    },
    channel: {
      type: "username",
      name: "@northwind_alerts",
      description: "Неофициальный Telegram-канал, публикующий ссылки на домен-двойник.",
      status: "unverified",
      risk: "high",
      attributes: { Платформа: "Telegram", Ссылка: "https://t.me/northwind_alerts" },
    },
    feed: {
      type: "source",
      name: "Фид мониторинга упоминаний",
      description: "Внутренний поток публичных упоминаний бренда и новых доменов.",
      status: "confirmed",
      risk: "medium",
      attributes: { Тип: "мониторинг", Частота: "ежедневно" },
    },
  };

  const brandEntityIds: Record<string, string> = {};
  for (const [key, entity] of Object.entries(brandEntities)) {
    const id = randomUUID();
    brandEntityIds[key] = id;
    insertEntity.run(
      id,
      brandId,
      entity.type,
      entity.name,
      JSON.stringify(entity.aliases ?? []),
      entity.description,
      entity.status,
      entity.risk,
      JSON.stringify(entity.attributes),
      daysAgo(7),
      daysAgo(2),
    );
  }

  const brandNotes = [
    {
      title: "Сводка за неделю",
      folder: "01 · Мониторинг",
      pinned: true,
      entities: ["org", "lookalike", "channel"],
      content: `# Сводка за неделю

- Обнаружен новый домен-двойник: **nordwind-logistics.example**.
- Домен копирует страницу входа и собирает учётные данные.
- Ссылка распространяется через неофициальный канал @northwind_alerts.
- Официальный домен и инфраструктура не скомпрометированы по публичным данным.

## Рекомендации
1. Зафиксировать доказательства (скриншоты, дата, URL).
2. Передать домен в процедуру блокировки.
3. Предупредить сотрудников.

См. [[Фишинговый домен]].

#фишинг #мониторинг #приоритет`,
    },
    {
      title: "Фишинговый домен",
      folder: "01 · Мониторинг",
      entities: ["lookalike", "channel", "feed"],
      content: `# Фишинговый домен

| Параметр | Значение |
| --- | --- |
| Домен | nordwind-logistics.example |
| Тип | lookalike (замена буквы w → d) |
| Дата регистрации | 2026-11-02 |
| Содержимое | копия формы входа |
| Распространение | Telegram @northwind_alerts |

**Метод обнаружения:** ежедневный фид новых доменов + сравнение с официальным доменом.

**Ограничения:** не взаимодействовать с формой входа и не вводить реальные данные.

#фишинг #ioc`,
    },
  ];

  for (const note of brandNotes) {
    const id = randomUUID();
    insertNote.run(
      id,
      brandId,
      note.title,
      note.content,
      note.folder,
      1,
      daysAgo(4),
      daysAgo(2),
    );
    for (const entityKey of note.entities) {
      linkNoteEntity.run(id, brandEntityIds[entityKey]);
    }
  }

  insertRelation.run(
    randomUUID(),
    brandId,
    brandEntityIds.lookalike,
    brandEntityIds.org,
    "имитирует",
    "high",
    daysAgo(2),
  );
  insertRelation.run(
    randomUUID(),
    brandId,
    brandEntityIds.channel,
    brandEntityIds.lookalike,
    "распространяет",
    "medium",
    daysAgo(2),
  );
}
