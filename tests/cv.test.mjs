import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseCv } from '../scripts/parse-cv.mjs';
import { validateCv } from '../src/lib/cv.mjs';

const stacked = `Alex River
Mobile Developer
Profil
Je développe des applications.
Expérience professionnelle
Développeur
Atelier Exemple
2021 – Présent
• Tests automatisés
Formation
2016 - 2020 | Licence | Université Exemple
Compétences: Kotlin, SQL; Kotlin
Langues
English
`;
test('stacked French headings, leading dates, bullets and unrated skills', () => {
    const { draft } = parseCv(stacked);
    const cv = validateCv(draft);
    assert.equal(cv.headline, 'Mobile Developer');
    assert.deepEqual(cv.experience, [
        {
            title: 'Développeur',
            enterprise: 'Atelier Exemple',
            fromYear: '2021',
            toYear: 'Present',
            team: '',
            keyWords: [],
            tasks: ['Tests automatisés'],
        },
    ]);
    assert.equal(cv.education[0].degree, 'Licence');
    assert.deepEqual(cv.skills, ['Kotlin', 'SQL']);
    assert.deepEqual(cv.certifications, []);
});

test('unknown, scanned and incomplete layouts do not become valid portfolios', () => {
    assert.throws(() => parseCv('\f\n'), /OCR/);
    const { draft, warnings } = parseCv(
        'One\nSummary\nLeft side       Right side\nExperience\nEngineer 2019-2021'
    );
    assert.ok(warnings.some((x) => x.includes('columns')));
    assert.ok(warnings.includes('Missing: education'));
    assert.throws(() => validateCv(draft), /name/);
});

test('month ranges reduce to years and suspicious fields fail validation', () => {
    const { draft, warnings } = parseCv(stacked.replace('2021 – Présent', 'May 2021 - June 2023'));
    assert.equal(validateCv(draft).experience[0].toYear, '2023');
    assert.ok(warnings.some((x) => x.includes('years')));
    for (const summary of [
        'tel: 555 010 1234',
        'person@example.test',
        '123 Example Road',
        '+33 1 23 45 67 89',
    ]) {
        assert.throws(() => validateCv({ ...draft, summary }));
    }
    assert.throws(() => validateCv({ ...draft, extra: 'unexpected' }));
    draft.experience[0].toYear = '2018';
    assert.throws(() => validateCv(draft), /year order/);
});

test('CLI creates a private draft, protects existing files and applies only valid reviewed data', (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'cv-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const cwd = join(dir, 'project');
    mkdirSync(join(cwd, 'src/data'), { recursive: true });
    const run = (...args) =>
        spawnSync(process.execPath, [resolve('scripts/cv.mjs'), ...args], {
            cwd,
            encoding: 'utf8',
        });
    const target = join(cwd, 'src/data/cv.json');
    writeFileSync(target, 'null');
    const draft = join(dir, 'blank.portfolio.json');
    assert.equal(run('--blank').status, 0);
    assert.match(run('--blank').stderr, /already exists/);
    assert.match(run('--apply', draft).stderr, /Complete this field/);
    assert.equal(readFileSync(target, 'utf8'), 'null');
    writeFileSync(draft, JSON.stringify(parseCv(stacked).draft));
    assert.equal(run('--apply', draft).status, 0);
    const applied = readFileSync(target, 'utf8');
    assert.equal(JSON.parse(applied).name, 'Alex River');
    assert.match(run('--apply', draft).stderr, /protected/);
    assert.equal(readFileSync(target, 'utf8'), applied);
});

test('extract a synthetic PDF with right-aligned dates through the CLI', (t) => {
    if (!process.env.CI && spawnSync('pdftotext', ['-v']).error)
        return t.skip('Poppler unavailable');
    const dir = mkdtempSync(join(tmpdir(), 'cv-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const pdf = join(dir, 'Sample CV.pdf');
    const run = () => spawnSync(process.execPath, ['scripts/cv.mjs', pdf], { encoding: 'utf8' });
    writeFileSync(pdf, 'not a PDF');
    assert.match(run().stderr, /Cannot read PDF/);
    writeFileSync(pdf, readFileSync('tests/fixtures/sample.pdf'));
    const result = run();
    assert.equal(result.status, 0, result.stderr);
    const raw = readFileSync(join(dir, 'Sample CV.portfolio.json'), 'utf8');
    assert.doesNotMatch(raw + result.stdout, /example.test|555|Sample Street/);
    const cv = validateCv(JSON.parse(raw));
    assert.equal(cv.name, 'Morgan Vale');
    assert.equal(cv.experience.length, 2);
    assert.equal(cv.experience[0].tasks.length, 2);
    assert.equal(cv.education[0].university, 'Example University');
    assert.deepEqual(cv.certifications, ['Example Cloud Foundation']);
    assert.equal(cv.showExistingContacts, false);
});

test('the CLI refuses PDFs in the project and reports a missing extractor safely', () => {
    const run = (path, env) =>
        spawnSync(process.execPath, ['scripts/cv.mjs', path], { encoding: 'utf8', env });
    assert.match(run('tests/fixtures/sample.pdf').stderr, /outside this project/);
    const dir = mkdtempSync(join(tmpdir(), 'cv-'));
    try {
        const pdf = join(dir, 'sample.pdf');
        writeFileSync(pdf, readFileSync('tests/fixtures/sample.pdf'));
        assert.match(run(pdf, { ...process.env, PATH: dir }).stderr, /Install Poppler/);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test('two-column PDF keeps sidebars separate from work, education and contact details', (t) => {
    if (!process.env.CI && spawnSync('pdftotext', ['-v']).error)
        return t.skip('Poppler unavailable');
    const dir = mkdtempSync(join(tmpdir(), 'columns-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const pdf = join(dir, 'columns.pdf');
    writeFileSync(pdf, readFileSync('tests/fixtures/columns.pdf'));
    const result = spawnSync(process.execPath, ['scripts/cv.mjs', pdf], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Two columns/);
    const raw = readFileSync(join(dir, 'columns.portfolio.json'), 'utf8');
    assert.doesNotMatch(raw + result.stdout, /private@example|555|Sample Road/);
    const cv = validateCv(JSON.parse(raw));
    assert.equal(cv.name, 'Taylor Reed');
    assert.equal(cv.experience.length, 2);
    assert.deepEqual(cv.experience[0], {
        title: 'Data Engineer',
        enterprise: 'Demo Works',
        team: 'Metrics Team',
        keyWords: ['Internal Toolkit', 'SQL'],
        fromYear: '2022',
        toYear: 'Present',
        tasks: [
            'Built a dashboard for weekly reports and maintained data pipelines.',
            'Provided technical contact for partner teams.',
        ],
    });
    assert.equal(cv.experience[1].toYear, '2022');
    assert.deepEqual(cv.education, [
        {
            degree: 'Dual degree, Applied Science',
            university: 'Sample College, Example City',
            fromYear: '2014',
            toYear: '2018',
        },
    ]);
    assert.deepEqual(cv.skills, [
        'SQL',
        'Data Modeling',
        'Python',
        'Cross-team Coordination',
        'Containers (basic)',
    ]);
    assert.deepEqual(cv.certifications, ['Example Data Certificate']);
    assert.deepEqual(cv.languages, ['Spanish – native', 'French']);
    assert.deepEqual(cv.interests, ['Painting', 'Hiking']);
});

test('reject timeline, role, language and fragment labels as skills even after editing', () => {
    const invalid = [
        '2024 – Present',
        'Technical Lead',
        'Analyst Team',
        'English – professional',
        '(basic)',
        'fragment.',
        'Software Engineer',
    ];
    const { draft, warnings } = parseCv(
        stacked + 'Skills\n' + invalid.join('\n') + '\nKOTLIN, Kotlin\nAtelier Exemple'
    );
    assert.ok(warnings.some((w) => w.includes('Uncertain skill')));
    assert.deepEqual(draft.skills, ['Kotlin', 'SQL']);
    for (const skill of invalid)
        assert.throws(() => validateCv({ ...draft, skills: [skill] }), /skill label/);
    assert.throws(() => validateCv({ ...draft, skills: ['SQL', 'sql'] }), /duplicate/);
});
