import { z } from "zod";
import { ids, metrics, shift, sourceIds } from "./model";

// The optional local collector authenticates with Google on the operator's machine.
// Accept only the bounded aggregate format when the server has no Google identity.
const reading = z.number().nonnegative().max(1e14).nullable();
const series = z.strictObject({
  points: z
    .array(z.strictObject({ date: z.iso.date(), value: reading }))
    .refine((points) => points.length === 56 || points.length === 360),
  totals: z
    .partialRecord(
      z.enum(["7", "28", "30", "90", "180"]),
      z.tuple([reading, reading]),
    )
    .optional(),
});
const source = z
  .strictObject({
    source: z.enum(sourceIds),
    property: z.union([
      z.literal("https://www.pokitstory.com/"),
      z.string().regex(/^\d{4,14}$/),
    ]),
    checked: z.iso.datetime(),
    error: z.string().max(120).optional(),
    warning: z.string().max(120).optional(),
    success: z.iso.datetime().optional(),
    end: z.iso.date().optional(),
    zone: z
      .string()
      .max(50)
      .refine((zone) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: zone });
          return true;
        } catch {
          return false;
        }
      })
      .optional(),
    data: z.partialRecord(z.enum(ids), series),
    ranks: z
      .array(
        z.strictObject({
          title: z.string().max(50),
          unit: z.string().max(12),
          rows: z
            .array(
              z.strictObject({
                label: z.string().max(100),
                value: z.number().nonnegative(),
              }),
            )
            .max(10),
        }),
      )
      .max(2),
  })
  .refine((s) => {
    if (s.error)
      return (
        !s.success && !s.end && !Object.keys(s.data).length && !s.ranks.length
      );
    if (!s.end || !s.success || !s.zone || !Object.keys(s.data).length)
      return false;
    const end = s.end;
    return ids.every(
      (id) =>
        !s.data[id] ||
        (metrics[id][0] === s.source &&
          s.data[id]!.points.every(
            (p, i) => p.date === shift(end, i + 1 - s.data[id]!.points.length),
          )),
    );
  });
export const imported = z
  .array(source)
  .length(3)
  .refine((rows) => new Set(rows.map((s) => s.source)).size === 3);
