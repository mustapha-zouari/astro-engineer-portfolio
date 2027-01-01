// Poppler's TSV line boxes keep each column separate, even at the same baseline.
function columns({ width, lines }, warnings) {
    const anchors = new Map();
    for (const { x } of lines) {
        const key = Math.round(x);
        if (key > width * 0.2 && key < width * 0.8) anchors.set(key, (anchors.get(key) ?? 0) + 1);
    }
    for (const [start, count] of [...anchors].sort((a, b) => b[1] - a[1])) {
        if (count < 3) break;
        const right = lines.filter((l) => l.x >= start - 3);
        // Right-aligned date labels are part of a single column.
        if (right.filter((l) => /\p{L}{3}/u.test(l.text) && !/\d{4}/.test(l.text)).length < 3)
            continue;
        const left = lines.filter((l) => l.end < start - 5);
        if (left.length < 3) continue;
        const top = Math.max(left[0].y, right[0].y);
        const bottom = Math.min(left.at(-1).y, right.at(-1).y);
        if (bottom - top < 25) continue;
        const spanning = lines.filter((l) => l.x < start - 3 && l.end >= start - 5);
        if (spanning.some((l) => l.y >= top)) continue;
        warnings.add('Two columns detected. Check reading order and section boundaries.');
        // Keep full-width headers with the first column. Never join columns across a gutter.
        return [lines.filter((l) => l.x < start - 3), right];
    }
    return [lines];
}

export function readLayout(tsv, warnings) {
    const pages = [];
    let page, line;
    for (const row of tsv.split(/\r?\n/)) {
        const cells = row.split('\t');
        const [x, y, width, height] = cells.slice(6, 10).map(Number);
        if (cells[0] === '1') {
            page = { width, lines: [] };
            pages.push(page);
            line = undefined;
        } else if (cells[0] === '4' && page) {
            line = { x, y, end: x + width, height, text: '' };
            page.lines.push(line);
        } else if (cells[0] === '5' && line) {
            line.text += (line.text ? ' ' : '') + cells[11];
        }
    }
    const groups = [];
    for (const page of pages) {
        page.lines.sort((a, b) => a.y - b.y || a.x - b.x);
        for (const column of columns(page, warnings)) {
            const rows = [];
            for (const box of column) {
                const last = rows.at(-1);
                if (last && Math.abs(last.y - box.y) < Math.min(last.height, box.height) * 0.45) {
                    const [first, second] = last.x <= box.x ? [last, box] : [box, last];
                    const gap = second.x - first.end;
                    const alignedDate = /\d{4}/.test(second.text) || /\d{4}/.test(first.text);
                    const separator = gap > 12 && !alignedDate ? '    ' : ' ';
                    rows[rows.length - 1] = {
                        ...first,
                        end: second.end,
                        text: first.text + separator + second.text,
                    };
                } else rows.push(box);
            }
            groups.push(rows);
        }
    }
    return groups;
}
