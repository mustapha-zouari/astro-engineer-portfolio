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
