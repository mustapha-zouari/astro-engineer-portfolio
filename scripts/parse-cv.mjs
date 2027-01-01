import { readLayout } from './cv-layout.mjs';
import { sensitive, isSkill } from '../src/lib/cv.mjs';

const headings = {
    summary: /^(?:professional summary|summary|about me|profile|profil|résumé|à propos)$/i,
    experience:
        /^(?:(?:professional|work) experience|employment(?: history)?|experience|expériences?(?: professionnelles?)?)$/i,
    education: /^(?:education|academic background|formation[s]?|études)$/i,
    skills: /^(?:(?:technical |core )?skills|technologies|compétences(?: techniques)?)$/i,
    certifications: /^(?:certifications?|certificates|licenses and certifications)$/i,
    languages: /^(?:languages?|langues)$/i,
    interests: /^(?:interests?|hobbies|loisirs|centres d’intérêt)$/i,
    other: /^(?:projects?|references?|contact(?: information)?|personal details|awards?|publications?|volunteering|projets?)$/i,
};
const months =
    /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(?=\d{4}\b)/gi;
const dates =
    /\b((?:19|20)\d{2})\s*(?:[-–—]|to|à)\s*((?:19|20)\d{2}|present|current|présent|aujourd'hui)\b/i;

const numericMonth = /\b(?:0?[1-9]|1[0-2])[/.](?=\d{4}\b)/g;
const normalize = (line) => line.replace(months, '').replace(numericMonth, '');

function entries(lines, kind, warnings) {
    const result = [];
    let pending = [];
    let active, taskX;
    for (const { line, number, bullet, x, technologies } of lines) {
        if (technologies) {
            if (active && !pending.length) active.keyWords = skills([{ line }], warnings);
            else warnings.add('Unassigned technology list omitted.');
            taskX = undefined;
            continue;
        }
        const normalized = normalize(line);
        const match = normalized.match(dates);
        if (match && normalized !== line) warnings.add('Dates use years only. Check the timeline.');
        if (!match) {
            if (active && !pending.length && kind === 'experience' && bullet) {
                active.tasks.push(line);
                taskX = x;
            } else if (
                active &&
                taskX !== undefined &&
                x > taskX + 2 &&
                !pending.length &&
                !/[.!?]$/.test(active.tasks.at(-1))
            ) {
                active.tasks[active.tasks.length - 1] += ' ' + line;
            } else pending.push(line);
            continue;
        }
        taskX = undefined;
        active = undefined;
        const label = normalized.replace(dates, '').replace(/^[\s|,–—-]+|[\s|,–—-]+$/g, '');
        const rows = [...pending, label].filter(Boolean);
        const parts =
            rows.length === 1 ? rows[0].split(/\s*[|•]\s*|\s+(?:at|[-–—])\s+|,\s+/i) : rows;
        let team = '';
        if (
            kind === 'experience' &&
            parts.length === 2 &&
            /,\s+.+\b(?:team|équipe)\b/i.test(parts[1])
        ) {
            const [company, ...rest] = parts[1].split(/,\s+/);
            parts[1] = company;
            team = rest.join(', ');
        }
        pending = [];
        if (
            (label && !normalized.startsWith(match[0]) && !normalized.endsWith(match[0])) ||
            parts.length !== 2 ||
            !parts.every(Boolean) ||
            parts.some((v) => /\d{4}|[|•]/.test(v))
        ) {
            warnings.add(
                kind + ' near line ' + number + ': check title, organization and years manually'
            );
            continue;
        }
        const period = { fromYear: match[1], toYear: /^\d/.test(match[2]) ? match[2] : 'Present' };
        active =
            kind === 'experience'
                ? { ...period, title: parts[0], enterprise: parts[1], team, tasks: [] }
                : { ...period, degree: parts[0], university: parts[1] };
        result.push(active);
    }
    if (pending.length)
        warnings.add('Unassigned ' + kind + ' lines omitted. Check descriptions and dates.');
    return result;
}

const splitLabels = (value) =>
    value
        .split(/[,;|•·]/)
        .map((x) => x.trim())
        .filter(Boolean);

function skills(lines, warnings) {
    const labels = new Map();
    let paragraph = '';
    function flush() {
        for (const label of splitLabels(paragraph)) {
            if (isSkill(label)) labels.set(label.toLowerCase(), label);
            else warnings.add('Uncertain skill omitted. Review labels and qualifiers.');
        }
        paragraph = '';
    }
    for (const { line, bullet } of lines) {
        if (/^[A-ZÀ-Ü ]{5,}$/.test(line)) {
            flush();
            warnings.add('Check uppercase skill group headings and acronyms.');
            continue;
        }
        if (bullet || (!paragraph.includes('·') && !line.startsWith('·'))) flush();
        paragraph += (paragraph ? ' ' : '') + line;
    }
    flush();
    return [...labels.values()];
}

export function parsePdf(tsv) {
    const warnings = new Set();
    return parseGroups(readLayout(tsv, warnings), warnings);
}
export function parseCv(raw) {
    return parseGroups(
        [raw.split(/\r?\n|\f/).map((text) => ({ text, x: text.search(/\S/) }))],
        new Set()
    );
}
function parseGroups(groups, warnings) {
    if (!groups.some((rows) => rows.some((row) => /\p{L}/u.test(row.text))))
        throw new Error('No readable text. For a scan, run offline OCR first or use --blank.');
    const sections = {
        header: [],
        summary: [],
        experience: [],
        education: [],
        skills: [],
        certifications: [],
        other: [],
        languages: [],
        interests: [],
    };
    let number = 0;
    for (const group of groups) {
        let section = 'header';
        for (const { text, x } of group) {
            number++;
            let line = text.trim();
            if (!line) continue;
            const [heading, ...inline] = line.split(/:\s*/);
            const key = Object.keys(headings).find((k) => headings[k].test(heading));
            const technologies =
                section === 'experience' && /^technologies$/i.test(heading) && inline.length > 0;
            if (key) {
                if (!technologies) section = key;
                line = inline.join(': ').trim();
                if (!line) continue;
            }
            if (section === 'other') continue;
            if (!key && /^(?:[A-ZÀ-Ü]+ ){0,3}[A-ZÀ-Ü]{4,}:?$/.test(line) && section === 'summary') {
                warnings.add(
                    'Unrecognized heading near line ' + number + '. Check for omitted sections.'
                );
                section = 'other';
                continue;
            }
            const bullet = /^[•●▪*-]\s+/.test(line);
            line = line.replace(/^[•●▪*-]\s+/, '');
            if (/\s{4,}/.test(line) && !dates.test(normalize(line))) {
                warnings.add('Possible columns omitted. Check reading order or use --blank.');
                continue;
            }
            line = line.replace(/\s+/g, ' ');
            if (
                sensitive(
                    ['experience', 'education'].includes(section)
                        ? normalize(line).replace(dates, '')
                        : line
                )
            ) {
                warnings.add('Possible personal details omitted. Verify privacy before applying.');
                continue;
            }
            sections[section].push({ line, number, bullet, x, technologies });
        }
    }
    if (sections.header.length > 2)
        warnings.add('Extra header lines omitted. Verify name and headline.');
    const [first = '', second = ''] = sections.header.map((x) => x.line);
    const name = /^[\p{L}.'’-]+(?: [\p{L}.'’-]+){1,4}$/u.test(first) ? first : '';
    if (name)
        warnings.add(
            'Verify header and entry order: name before headline, title or degree before organization.'
        );
    const experience = entries(sections.experience, 'experience', warnings);
    const roleLabels = new Set(
        experience.flatMap((role) =>
            [role.enterprise, role.title, role.team].map((value) => value.toLowerCase())
        )
    );
    const draft = {
        name,
        headline: name && second.length <= 100 && !/\d|,/.test(second) ? second : '',
        summary: sections.summary.map((x) => x.line).join(' '),
        experience,
        education: entries(sections.education, 'education', warnings),
        skills: skills(sections.skills, warnings).filter(
            (label) => !roleLabels.has(label.toLowerCase())
        ),
        languages: sections.languages.flatMap((x) => splitLabels(x.line)),
        interests: sections.interests.flatMap((x) => splitLabels(x.line)),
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
