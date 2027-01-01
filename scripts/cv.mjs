import { execFileSync } from 'node:child_process';
import {
    readFileSync,
    writeFileSync,
    realpathSync,
    statSync,
    renameSync,
    unlinkSync,
} from 'node:fs';
import { resolve, relative, isAbsolute, sep } from 'node:path';
import { format } from 'prettier';
import { validateCv } from '../src/lib/cv.mjs';
import { parsePdf } from './parse-cv.mjs';

function extract(file) {
    if (
        !file.toLowerCase().endsWith('.pdf') ||
        !statSync(file).isFile() ||
        statSync(file).size > 15 * 1024 * 1024
    )
        throw new Error('Choose a local PDF under 15 MB.');
    try {
        return execFileSync('pdftotext', ['-tsv', '-enc', 'UTF-8', file, '-'], {
            encoding: 'utf8',
            timeout: 15000,
            maxBuffer: 4 * 1024 * 1024,
            stdio: ['ignore', 'pipe', 'pipe'],
        });
    } catch (error) {
        throw new Error(
            error.code === 'ENOENT'
                ? 'Install Poppler (pdftotext) or use --blank.'
                : 'Cannot read PDF. Check pdftotext -tsv support, encryption, size and document integrity.'
        );
    }
}

async function run(args) {
    const target = 'src/data/cv.json';
    if (args[0] === '--apply' && args.length === 2) {
        const input = readFileSync(args[1], 'utf8');
        let data;
        try {
            data = JSON.parse(input);
        } catch {
            throw new Error('Invalid draft JSON. Check quotes and commas.');
        }
        const cv = validateCv(data);
        const formatted = await format(JSON.stringify(cv), {
            parser: 'json',
            tabWidth: 4,
            printWidth: 100,
        });
        const tmp = target + '.tmp';
        writeFileSync(tmp, formatted, { flag: 'wx', mode: 0o600 });
        try {
            if (readFileSync(target, 'utf8').trim() !== 'null')
                throw new Error(
                    'Existing portfolio protected. Merge the draft manually into ' + target + '.'
                );
            renameSync(tmp, target);
        } catch (error) {
            unlinkSync(tmp);
            throw error;
        }
        console.log(
            'Applied to ' +
                target +
                '. Review git diff and npm run dev before committing. Nothing was published.'
        );
        return;
    }
    if (args.length !== 1 || (args[0].startsWith('--') && args[0] !== '--blank')) {
        console.log(
            'npm run cv -- "/path/to/resume.pdf"\nnpm run cv -- --blank\nnpm run cv -- --apply "/path/to/resume.portfolio.json"'
        );
        if (args.length !== 1 || args[0] !== '--help') process.exitCode = 1;
        return;
    }
    const blank = args[0] === '--blank';
    const file = blank ? resolve('..', 'blank.pdf') : realpathSync(args[0]);
    const path = relative(realpathSync('.'), file);
    if (!isAbsolute(path) && !path.startsWith('..' + sep))
        throw new Error('Keep the source PDF outside this project, including public/.');
    const { draft, warnings } = blank
        ? {
              draft: {
                  name: '',
                  headline: '',
                  summary: '',
                  experience: [
                      { title: '', enterprise: '', fromYear: '', toYear: '', team: '', tasks: [] },
                  ],
                  education: [{ degree: '', university: '', fromYear: '', toYear: '' }],
                  skills: [],
                  certifications: [],
                  languages: [],
                  interests: [],
                  showExistingContacts: false,
                  showExistingResume: false,
                  showExistingExtras: false,
              },
              warnings: ['Fill required fields and remove unused rows.'],
          }
        : parsePdf(extract(file));
    const output = file.replace(/\.pdf$/i, '.portfolio.json');
    writeFileSync(output, JSON.stringify(draft, null, 4) + '\n', { flag: 'wx', mode: 0o600 });
    console.log('Draft saved:', output);
    if (!blank) {
        console.log(
            ['experience', 'education', 'skills', 'certifications', 'languages', 'interests']
                .map((key) => key + ' ' + draft[key].length)
                .join(' · ')
        );
        try {
            validateCv(draft);
        } catch (error) {
            console.log(error.message);
        }
    }
    for (const warning of warnings) console.log('-', warning);
    console.log(
        'Open the JSON and check every field, dates, missing sections and privacy. Remove any private information.'
    );
    console.log(
        'Applying overrides displayed identity, home text and biography. Imported languages and interests replace existing extras unless opted out. Existing contact links and resume stay hidden unless enabled. Your TypeScript files stay intact.'
    );
    console.log('After review: npm run cv -- --apply', "'" + output.replaceAll("'", "'\\''") + "'");
}
try {
    await run(process.argv.slice(2));
} catch (error) {
    console.error(
        error.code === 'EEXIST'
            ? 'File already exists. Move it aside before trying again: ' + error.path
            : error.message
    );
    process.exitCode = 1;
}
