import { sensitive } from '../src/lib/cv.mjs';

const headings = {
    summary: /^(?:professional summary|summary|about me|profile|profil|résumé|à propos)$/i,
    experience:
        /^(?:(?:professional|work) experience|employment(?: history)?|experience|expériences?(?: professionnelles?)?)$/i,
    education: /^(?:education|academic background|formation[s]?|études)$/i,
    skills: /^(?:(?:technical |core )?skills|technologies|compétences(?: techniques)?)$/i,
    certifications: /^(?:certifications?|certificates|licenses and certifications)$/i,
    other: /^(?:projects?|languages?|interests?|references?|contact(?: information)?|personal details|awards?|publications?|volunteering|hobbies|langues|loisirs|projets?)$/i,
};
const months =
    /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(?=\d{4}\b)/gi;
const dates =
    /\b((?:19|20)\d{2})\s*(?:[-–—]|to|à)\s*((?:19|20)\d{2}|present|current|présent|aujourd'hui)\b/i;

function entries(lines, kind, warnings) {
    const result = [];
    let pending = [],
        active;
    for (const { line, number, bullet } of lines) {
        const normalized = line.replace(months, '');
        const match = normalized.match(dates);
        if (match && normalized !== line) warnings.add('Dates use years only. Check the timeline.');
        if (!match) {
            if (bullet && active && !pending.length && kind === 'experience')
                active.tasks.push(line);
            else pending.push(line);
            continue;
        }
        active = undefined;
        const label = normalized.replace(dates, '').replace(/^[\s|,–—-]+|[\s|,–—-]+$/g, '');
        const parts = [...pending, label]
            .filter(Boolean)
            .flatMap((value) => value.split(/\s*[|•]\s*|\s+(?:at|@|[-–—])\s+|,\s+/i));
        pending = [];
        if (
            (label && !normalized.startsWith(match[0]) && !normalized.endsWith(match[0])) ||
            parts.length !== 2 ||
            !parts.every(Boolean) ||
            parts.some((v) => /\d{4}/.test(v))
        ) {
            warnings.add(
                kind + ' near line ' + number + ': check title, organization and years manually'
            );
            continue;
        }
        const period = { fromYear: match[1], toYear: /^\d/.test(match[2]) ? match[2] : 'Present' };
        active =
            kind === 'experience'
                ? { ...period, title: parts[0], enterprise: parts[1], team: '', tasks: [] }
                : { ...period, degree: parts[0], university: parts[1] };
        result.push(active);
    }
    if (pending.length)
        warnings.add('Unassigned ' + kind + ' lines omitted. Check descriptions and dates.');
    return result;
}

export function parseCv(raw) {
    if (!/\p{L}/u.test(raw))
        throw new Error('No readable text. For a scan, run offline OCR first or use --blank.');
    const sections = {
        header: [],
        summary: [],
        experience: [],
        education: [],
        skills: [],
        certifications: [],
        other: [],
    };
    let section = 'header';
    const warnings = new Set();
    for (const [index, source] of raw.split(/\r?\n|\f/).entries()) {
        let line = source.trim();
        if (!line) continue;
        const [heading, ...inline] = line.split(/:\s*/);
        const key = Object.keys(headings).find((k) => headings[k].test(heading));
        if (key) {
            section = key;
            line = inline.join(': ').trim();
            if (!line) continue;
        }
        if (section === 'other') continue;
        if (!key && /^(?:[A-ZÀ-Ü]+ ){0,3}[A-ZÀ-Ü]{4,}:?$/.test(line) && section === 'summary') {
            warnings.add(
                'Unrecognized heading near line ' + (index + 1) + '. Check for omitted sections.'
            );
            section = 'other';
            continue;
        }
        const bullet = /^[•●▪*-]\s+/.test(line);
        line = line.replace(/^[•●▪*-]\s+/, '');
        if (/\s{4,}/.test(line) && !dates.test(line.replace(months, ''))) {
            warnings.add('Possible columns omitted. Check reading order or use --blank.');
            continue;
        }
        line = line.replace(/\s+/g, ' ');
        if (
            sensitive(
                ['experience', 'education'].includes(section)
                    ? line.replace(months, '').replace(dates, '')
                    : line
            )
        ) {
            warnings.add('Possible personal details omitted. Verify privacy before applying.');
            continue;
        }
        sections[section].push({ line, number: index + 1, bullet });
    }
    if (sections.header.length > 2)
        warnings.add('Extra header lines omitted. Verify name and headline.');
    const [first = '', second = ''] = sections.header.map((x) => x.line);
    const name = /^[\p{L}.'’-]+(?: [\p{L}.'’-]+){1,4}$/u.test(first) ? first : '';
    if (name)
        warnings.add(
            'Verify header and entry order: name before headline, title or degree before organization.'
        );
    const draft = {
        name,
        headline: name && second.length <= 100 && !/\d|,/.test(second) ? second : '',
        summary: sections.summary.map((x) => x.line).join(' '),
        experience: entries(sections.experience, 'experience', warnings),
        education: entries(sections.education, 'education', warnings),
        skills: [
            ...new Set(
                sections.skills
                    .flatMap((x) => x.line.split(/[,;|•]/))
                    .map((s) => s.trim())
                    .filter(Boolean)
            ),
        ],
        certifications: sections.certifications.map((x) => x.line),
        showExistingContacts: false,
        showExistingResume: false,
        showExistingExtras: false,
    };
    for (const [key, value] of Object.entries(draft))
        if (value.length === 0) warnings.add('Missing: ' + key);
    if (draft.experience.some((role) => !role.tasks.length))
        warnings.add('Some roles have no bullet points.');
    return { draft, warnings: [...warnings] };
}
