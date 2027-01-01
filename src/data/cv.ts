import raw from './cv.json' with { type: 'json' };
import { validateCv } from '../lib/cv.mjs';
import type { ProfessionalExperience, Education } from './biography/types';

export const cv = raw === null ? null : validateCv(raw);
export const importedExperience: ProfessionalExperience[] | undefined = cv?.experience.map(
    (role) => ({ ...role, icon: '', keyWords: [] })
);
export const importedEducation: Education[] | undefined = cv?.education.map((degree) => ({
    ...degree,
    icon: '',
}));
