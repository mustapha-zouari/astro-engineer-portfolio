#!/usr/bin/env node
/**
 * Compare a built Astro site against a baseline build.
 *
 * Usage:
 *   node scripts/check-parity.mjs <baseline-dist> <current-dist>
 *
 * The check ignores build-generated details (scoped style hashes, script
 * minification, stylesheet filenames) and compares the rendered page structure,
 * visible text, metadata, links, assets, and public files.
 */
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import * as parse5 from 'parse5';

const [baselineDir, currentDir] = process.argv.slice(2);

if (!baselineDir || !currentDir) {
    console.error('Usage: node scripts/check-parity.mjs <baseline-dist> <current-dist>');
    process.exit(2);
}

const ignoredAttributes = new Set(['srcset']);
const metadataAttributes = new Set([
    'content',
    'name',
    'property',
    'rel',
    'href',
    'src',
    'alt',
    'title',
    'aria-label',
    'download',
    'datetime',
    'id',
    'class',
    'target',
]);

async function listFiles(root, relative = '') {
    const entries = await readdir(path.join(root, relative), { withFileTypes: true });
    const files = [];

    for (const entry of entries) {
        const next = path.join(relative, entry.name);
        if (entry.isDirectory()) {
            files.push(...(await listFiles(root, next)));
        } else {
            files.push(next);
        }
    }

    return files;
}

function normalizeText(value) {
    return value.replace(/\s+/g, ' ').trim();
}

function isIgnoredAttribute(name) {
    return name.startsWith('data-astro-cid-') || ignoredAttributes.has(name);
}

function collectDocument(document) {
    const text = [];
    const metadata = [];
    const links = [];
    const structure = [];

    const visit = (node, depth = 0) => {
        if (node.nodeName === 'script' || node.nodeName === 'style') {
            return;
        }

        if (node.nodeName === '#comment') {
            return;
        }

        if (node.nodeName === '#text') {
            const normalized = normalizeText(node.value);
            if (normalized) {
                text.push(normalized);
            }
            return;
        }

        if (!node.tagName) {
            for (const child of node.childNodes ?? []) {
                visit(child, depth);
            }
            return;
        }

        const attributes = (node.attrs ?? [])
            .filter((attribute) => !isIgnoredAttribute(attribute.name))
            .filter(
                (attribute) =>
                    !(
                        (attribute.name === 'href' || attribute.name === 'src') &&
                        attribute.value.startsWith('/_astro/')
                    )
            )
            .map((attribute) => [attribute.name, attribute.value])
            .sort(([left], [right]) => left.localeCompare(right));

        structure.push(`${'  '.repeat(depth)}<${node.tagName}> ${JSON.stringify(attributes)}`);

        for (const [name, value] of attributes) {
            if (metadataAttributes.has(name)) {
                metadata.push(`${node.tagName}.${name}=${value}`);
            }
            if ((name === 'href' || name === 'src') && !value.startsWith('/_astro/')) {
                links.push(value);
            }
        }

        for (const child of node.childNodes ?? []) {
            visit(child, depth + 1);
        }
    };

    visit(document);

    return {
        text,
        metadata,
        links: links.sort(),
        structure,
    };
}

function diffLists(label, baseline, current, limit = 12) {
    const differences = [];
    const length = Math.max(baseline.length, current.length);

    for (let index = 0; index < length; index += 1) {
        if (baseline[index] !== current[index]) {
            differences.push({
                index,
                baseline: baseline[index],
                current: current[index],
            });
            if (differences.length >= limit) {
                break;
            }
        }
    }

    return differences.length ? { label, differences } : null;
}

const baselineFiles = (await listFiles(baselineDir))
    .filter((file) => file.endsWith('.html'))
    .sort();
const currentFiles = (await listFiles(currentDir)).filter((file) => file.endsWith('.html')).sort();

const problems = [];

if (JSON.stringify(baselineFiles) !== JSON.stringify(currentFiles)) {
    problems.push({
        file: '(routes)',
        message: 'HTML route list differs',
        baseline: baselineFiles,
        current: currentFiles,
    });
}

for (const file of baselineFiles) {
    if (!currentFiles.includes(file)) {
        continue;
    }

    const baselineHtml = await readFile(path.join(baselineDir, file), 'utf8');
    const currentHtml = await readFile(path.join(currentDir, file), 'utf8');
    const baseline = collectDocument(parse5.parse(baselineHtml));
    const current = collectDocument(parse5.parse(currentHtml));

    for (const label of ['text', 'metadata', 'links', 'structure']) {
        const diff = diffLists(label, baseline[label], current[label]);
        if (diff) {
            problems.push({ file, ...diff });
        }
    }
}

const publicFilePattern = /^(?!.*\.html$)(?!_astro\/)/;
const baselineAssets = (await listFiles(baselineDir)).filter((file) =>
    publicFilePattern.test(file)
);
const currentAssets = (await listFiles(currentDir)).filter((file) => publicFilePattern.test(file));
const assetHashes = new Map();

for (const [root, files, key] of [
    [baselineDir, baselineAssets, 'baseline'],
    [currentDir, currentAssets, 'current'],
]) {
    for (const file of files) {
        const hash = createHash('sha256')
            .update(await readFile(path.join(root, file)))
            .digest('hex');
        const entry = assetHashes.get(file) ?? {};
        entry[key] = hash;
        assetHashes.set(file, entry);
    }
}

for (const [file, hashes] of [...assetHashes].sort(([left], [right]) =>
    left.localeCompare(right)
)) {
    if (hashes.baseline !== hashes.current) {
        problems.push({
            file,
            message: 'Public asset differs or is missing',
            baseline: hashes.baseline,
            current: hashes.current,
        });
    }
}

if (problems.length === 0) {
    console.log(
        `Parity OK: ${baselineFiles.length} routes and ${assetHashes.size} public files match.`
    );
    process.exit(0);
}

for (const problem of problems) {
    console.error(`\n=== ${problem.file} :: ${problem.message ?? problem.label} ===`);
    if (problem.differences) {
        for (const difference of problem.differences) {
            console.error(`#${difference.index}`);
            console.error(`  baseline: ${JSON.stringify(difference.baseline)}`);
            console.error(`  current:  ${JSON.stringify(difference.current)}`);
        }
    } else {
        console.error(`  baseline: ${JSON.stringify(problem.baseline)}`);
        console.error(`  current:  ${JSON.stringify(problem.current)}`);
    }
}

console.error(`\n${problems.length} parity problem(s) found.`);
process.exit(1);
