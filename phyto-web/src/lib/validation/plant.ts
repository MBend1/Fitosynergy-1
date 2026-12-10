import { z } from 'zod';

/** Ограничения загружаемого фото: форматы и размер. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 МБ
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const imageSchema = z.object({
  mime: z.enum(ALLOWED_IMAGE_TYPES),
  /** base64 без префикса data: */
  base64: z.string().min(1),
  size: z.number().max(MAX_IMAGE_BYTES),
});

/**
 * Растение — справочная карточка. Вещества и дозировки здесь не задаются:
 * содержание активных веществ относится к сырью, а проверка норм — к продукту.
 */
export const plantSchema = z.object({
  ruName: z.string().trim().min(2, 'Укажите русское название').max(120),
  latinName: z.string().trim().min(2, 'Укажите латинское название').max(160),
  family: z.string().trim().max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  image: imageSchema.nullable().optional(),
});

/**
 * Партия сырья: пользователь сам указывает концентрацию веществ,
 * потому что она плавает от партии к партии. Никакой проверки норм здесь нет.
 */
export const materialSubstanceSchema = z.object({
  substanceId: z.number().int().positive().nullable().optional(),
  newSubstanceName: z.string().trim().max(120).nullable().optional(),
  contentPercent: z.number().min(0, 'Концентрация не может быть отрицательной').max(100),
});

export const rawMaterialSchema = z
  .object({
    plantId: z.number().int().positive('Выберите растение'),
    materialTypeId: z.number().int().positive('Выберите вид сырья'),
    name: z.string().trim().min(3, 'Укажите название партии').max(200),
    supplier: z.string().trim().max(200).optional(),
    /** Поставщик из справочника */
    supplierId: z.number().int().positive().optional(),
    batchNumber: z.string().trim().max(80).optional(),
    assayMethod: z.string().trim().max(120).optional(),
    /** дата производства в формате YYYY-MM-DD */
    producedAt: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Укажите дату в формате ГГГГ-ММ-ДД')
      .optional()
      .or(z.literal('')),
    description: z.string().trim().max(2000).optional(),
    substances: z.array(materialSubstanceSchema).min(1, 'Укажите хотя бы одно вещество'),
  })
  .superRefine((v, ctx) => {
    v.substances.forEach((s, i) => {
      if (!s.substanceId && !s.newSubstanceName?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['substances', i, 'substance'],
          message: 'Выберите вещество или введите название',
        });
      }
    });
  });

/**
 * Продукт — БАД или лекарственное средство.
 * Рецептура приходит вместе с продуктом: при сохранении создаётся версия
 * и снимок анализа.
 */
export const productSchema = z.object({
  name: z.string().trim().min(2, 'Укажите название продукта').max(160),
  kind: z.enum(['supplement', 'medicine']),
  dosageForm: z.string().trim().max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  note: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        materialId: z.number().int().positive(),
        massMg: z.number().positive('Масса должна быть больше нуля'),
      }),
    )
    .min(1, 'Добавьте хотя бы одно сырьё'),
});

/** Поставщик сырья — справочник организаций. */
export const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Укажите наименование').max(200),
  inn: z
    .string()
    .trim()
    .regex(/^(\d{10}|\d{12})?$/, 'ИНН — 10 или 12 цифр')
    .optional(),
  contactPerson: z.string().trim().max(120).optional(),
  contact: z.string().trim().max(160).optional(),
  address: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export type PlantInput = z.input<typeof plantSchema>;
export type RawMaterialInput = z.input<typeof rawMaterialSchema>;
export type ProductInput = z.input<typeof productSchema>;
export type ProductParsed = z.output<typeof productSchema>;
export type SupplierInput = z.input<typeof supplierSchema>;
