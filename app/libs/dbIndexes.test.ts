import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./prismadb', () => ({ default: {} }));

import { INDEXES } from './dbIndexes';

// Reads prisma/schema.prisma the way "prisma db push" would
function schemaIndexes() {
    const found: Record<string, string[]> = {};
    const schema = readFileSync('prisma/schema.prisma', 'utf8');
    for (const [, model, body] of schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)) {
        const indexes = [
            ...[...body.matchAll(/^\s*(\w+) .*@unique\b/gm)].map((m) => `unique ${m[1]}`),
            ...[...body.matchAll(/^\s*@@unique\(\[([^\]]+)\]\)/gm)].map((m) => `unique ${m[1].replace(/\s/g, '')}`),
            ...[...body.matchAll(/^\s*@@index\(\[([^\]]+)\]\)/gm)].map((m) => m[1].replace(/\s/g, '')),
        ];
        if (indexes.length) found[model] = indexes.sort();
    }
    return found;
}

describe('INDEXES', () => {
    it('lists every index in the schema, and no others', () => {
        const ours = Object.fromEntries(Object.entries(INDEXES).map(([model, list]) =>
            [model, list.map(({ fields, unique }) => `${unique ? 'unique ' : ''}${fields.join(',')}`).sort()]));
        expect(ours).toEqual(schemaIndexes());
    });
});
