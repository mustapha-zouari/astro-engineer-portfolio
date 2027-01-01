import { z } from 'zod';

// Exclude entire lines, including surrounding prose, rather than storing partial contact details.
export function sensitive(line) {
    return /^(?:contact|website|socials?)\s*[:|]|@|https?:|www\.|\b(?:email|phone|tel|address|location|linkedin|github\.com|born|nationality|adresse|téléphone|domicile)\b|(?:\d[ ().+/-]*){7}|^\d{1,5}\s+\p{L}|\b(?:street|avenue|boulevard|road|lane|rue|postcode|postal code|po box)\b/iu.test(
        line
    );
}

export function isSkill(value) {
    return (
        value.length <= 70 &&
        !sensitive(value) &&
        /\p{L}/u.test(value) &&
        !/\b(?:19|20)\d{2}\b|[|•·;,]|[.!?]$|^\(|\b(?:engineer|developer|architect|manager|present|native|bilingual|fluent|professional)\b|\b(?:team|lead)$/i.test(
            value
        )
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
const skillList = z
    .array(required.refine(isSkill, 'Check this skill label'))
    .max(100)
    .refine(
        (labels) => new Set(labels.map((label) => label.toLowerCase())).size === labels.length,
        'Remove duplicate skills'
    );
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
                        keyWords: skillList.default([]),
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
        skills: skillList,
        languages: list.default([]),
        interests: list.default([]),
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
