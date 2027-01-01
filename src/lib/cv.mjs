import { z } from 'zod';

// Exclude entire lines, including surrounding prose, rather than storing partial contact details.
export function sensitive(line) {
    return /@|https?:|www\.|\b(?:email|phone|tel|address|location|contact|linkedin|github\.com|born|nationality|adresse|téléphone|domicile)\b|(?:\d[ ().+/-]*){7}|^\d{1,5}\s+\p{L}|\b(?:street|avenue|boulevard|road|lane|rue|postcode|postal code|po box)\b/iu.test(
        line
    );
}

const text = z
    .string()
    .trim()
    .max(1200)
    .refine(
        (value) => !sensitive(value) && !/\p{C}/u.test(value),
        'Remove contact details or control characters'
    );
const required = text.refine(Boolean, 'Complete this field');
const year = z.string().regex(/^(19|20)\d{2}$/, 'Use a four-digit year');
const period = { fromYear: year, toYear: z.union([year, z.literal('Present')]) };
const chronological = (entry) => entry.toYear === 'Present' || entry.toYear >= entry.fromYear;
const list = z.array(required).max(100);
export const cvSchema = z
    .strictObject({
        name: required,
        headline: required,
        summary: required,
        experience: z
            .array(
                z
                    .strictObject({
                        ...period,
                        title: required,
                        enterprise: required,
                        team: text,
                        tasks: list,
                    })
                    .refine(chronological, 'Check year order')
            )
            .max(50),
        education: z
            .array(
                z
                    .strictObject({ ...period, degree: required, university: required })
                    .refine(chronological, 'Check year order')
            )
            .max(50),
        skills: list,
        certifications: list,
        showExistingContacts: z.boolean(),
        showExistingResume: z.boolean(),
        showExistingExtras: z.boolean(),
    })
    .refine(
        (cv) => cv.experience.length + cv.education.length > 0,
        'Add at least one role or degree'
    );

/** @param {unknown} input
 * @returns {import('zod').infer<typeof cvSchema>}
 */
export function validateCv(input) {
    const result = cvSchema.safeParse(input);
    if (!result.success)
        throw new Error(
            'Review the draft:\n' +
                result.error.issues
                    .map((issue) => (issue.path.join('.') || 'portfolio') + ' — ' + issue.message)
                    .join('\n')
        );
    return result.data;
}
