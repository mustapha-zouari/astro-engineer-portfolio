import test from 'node:test';
import assert from 'node:assert/strict';
import { publishedPosts } from '../src/lib/published.mjs';

const post = (id, number, locked = false) => ({ id, data: { id: number, locked } });
test('preserves unique routes and ignores teasers with or without IDs', () => {
    const live = [post('first', '1'), post('second', '2')];
    assert.deepEqual(
        publishedPosts([...live, post('draft', undefined, true), post('teaser', '1', true)]),
        live
    );
});
test('reports the duplicate ID and both sources', () => {
    assert.throws(
        () => publishedPosts([post('first', '2'), post('another', '2')]),
        /Duplicate published blog ID 2: first and another/
    );
});
