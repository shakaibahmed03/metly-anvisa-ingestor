import { z } from "zod";

const text = z.string().trim().min(1);
const fullDate = z.iso.date();
const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const activeSubstanceSchema = z.strictObject({
  name: text,
  strength: text.optional(),
  unit: text.optional(),
});

export const registrationSchema = z
  .strictObject({
    authorizationNumber: text,
    productName: text,
    country: z.literal("BR"),
    regulatoryAgency: z.literal("ANVISA"),
    activeSubstances: z.array(activeSubstanceSchema),
    maHolder: text.optional(),
    status: z.enum(["active", "inactive", "suspended", "withdrawn", "expired"]),
    authorizationDate: fullDate.optional(),
    expirationDate: z.union([fullDate, yearMonth]).optional(),
    isActive: z.boolean().optional(),
    regulatoryCategory: text.optional(),
    therapeuticClass: text.optional(),
    legalStatus: text.optional(),
    pharmaceuticalForm: text.optional(),
    sourceUrl: z.url(),
    scrapedAt: z.iso.datetime(),
    extra: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((r) => r.isActive === undefined || r.isActive === (r.status === "active"), {
    message: "isActive must agree with status",
    path: ["isActive"],
  });

export type ActiveSubstance = z.infer<typeof activeSubstanceSchema>;
export type ProductRegistration = z.infer<typeof registrationSchema>;
