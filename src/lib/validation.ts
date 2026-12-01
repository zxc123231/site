import { z } from "zod";
import { ENTITY_TYPES } from "./entity-meta";
import type { EntityType, FrameworkNode } from "./types";

const email = z.string().trim().toLowerCase().email("Укажите корректный email").max(120);
const password = z
  .string()
  .min(8, "Пароль должен содержать минимум 8 символов")
  .max(128, "Пароль слишком длинный")
  .regex(/[A-Za-zА-Яа-яЁё]/, "Добавьте хотя бы одну букву")
  .regex(/\d/, "Добавьте хотя бы одну цифру");

const entityTypeEnum = z.enum(
  ENTITY_TYPES as [EntityType, ...EntityType[]],
);

const attributes = z
  .record(z.string().max(60), z.string().max(1000))
  .refine((value) => Object.keys(value).length <= 50, {
    message: "Слишком много атрибутов (максимум 50)",
  });

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Имя должно быть не короче 2 символов").max(60),
  email,
  password,
  acceptTerms: z.literal(true, {
    error: "Нужно принять условия и правила этики",
  }),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Введите пароль").max(128),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Имя должно быть не короче 2 символов").max(60),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Введите текущий пароль"),
  newPassword: password,
});

export const investigationCreateSchema = z.object({
  name: z.string().trim().min(2, "Название должно быть не короче 2 символов").max(100),
  description: z.string().trim().max(2000).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Некорректный цвет")
    .optional(),
});

export const investigationUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(2000).optional(),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "Некорректный цвет")
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Нет полей для обновления",
  });

export const noteCreateSchema = z.object({
  investigationId: z.string().min(1),
  title: z.string().trim().max(160).optional(),
  folder: z.string().trim().max(80).optional(),
  content: z.string().max(500_000).optional(),
});

export const noteUpdateSchema = z
  .object({
    title: z.string().trim().max(160).optional(),
    content: z.string().max(500_000).optional(),
    folder: z.string().trim().max(80).optional(),
    pinned: z.boolean().optional(),
    entityIds: z.array(z.string().min(1)).max(500).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Нет полей для обновления",
  });

export const entityCreateSchema = z.object({
  investigationId: z.string().min(1),
  type: entityTypeEnum,
  name: z.string().trim().min(1, "Укажите название сущности").max(240),
  aliases: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  description: z.string().trim().max(4000).optional(),
  status: z.enum(["unverified", "confirmed", "archived"]).optional(),
  risk: z.enum(["low", "medium", "high"]).optional(),
  attributes: attributes.optional(),
  noteId: z.string().min(1).optional(),
});

export const entityUpdateSchema = z
  .object({
    type: entityTypeEnum.optional(),
    name: z.string().trim().min(1).max(240).optional(),
    aliases: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
    description: z.string().trim().max(4000).optional(),
    status: z.enum(["unverified", "confirmed", "archived"]).optional(),
    risk: z.enum(["low", "medium", "high"]).optional(),
    attributes: attributes.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Нет полей для обновления",
  });

export const relationCreateSchema = z.object({
  investigationId: z.string().min(1),
  sourceId: z.string().min(1),
  targetId: z.string().min(1),
  label: z.string().trim().min(1, "Укажите тип связи").max(80),
  confidence: z.enum(["low", "medium", "high"]).optional(),
});

export const checkoutSchema = z.object({
  planId: z.enum(["scout", "analyst", "team"]),
  interval: z.enum(["month", "year"]),
});

export const subscriptionActionSchema = z.object({
  action: z.enum(["cancel", "resume"]),
});

export const searchSchema = z.object({
  q: z.string().trim().min(2, "Минимум 2 символа").max(120),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

const frameworkUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => value === "" || /^https?:\/\//i.test(value), {
    message: "Ссылка должна начинаться с http:// или https://",
  });

export const frameworkNodeSchema: z.ZodType<FrameworkNode> = z.lazy(() =>
  z.object({
    id: z.string().min(1).max(80),
    label: z.string().trim().min(1, "Укажите название узла").max(120),
    url: frameworkUrl.optional(),
    children: z.array(frameworkNodeSchema).max(200),
  }),
);

export const frameworkSaveSchema = z
  .object({ tree: frameworkNodeSchema })
  .superRefine((value, ctx) => {
    let nodes = 0;
    let maxDepth = 0;
    const stack: Array<{ node: FrameworkNode; depth: number }> = [
      { node: value.tree, depth: 1 },
    ];
    while (stack.length > 0) {
      const current = stack.pop();
      if (!current) break;
      nodes += 1;
      if (current.depth > maxDepth) maxDepth = current.depth;
      if (nodes > 3000 || maxDepth > 20) break;
      for (const child of current.node.children) {
        stack.push({ node: child, depth: current.depth + 1 });
      }
    }
    if (nodes > 3000) {
      ctx.addIssue({
        code: "custom",
        path: ["tree"],
        message: "Слишком большое дерево (максимум 3000 узлов)",
      });
    }
    if (maxDepth > 20) {
      ctx.addIssue({
        code: "custom",
        path: ["tree"],
        message: "Слишком глубокая вложенность (максимум 20 уровней)",
      });
    }
  });
