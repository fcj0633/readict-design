// Deliberately imports only the product selection function, never the COL importer.
import {wordAt} from '../../readict-app/frontend/src/features/reader/engine/selection.ts';
import {readFileSync, writeFileSync} from 'node:fs';
const blocks = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const result = blocks.map(({text,...location}) => ({...location, spans: [...text.matchAll(/[A-Za-z'’\-]+/gu)].map(m => wordAt(text,m.index)).filter(Boolean)}));
writeFileSync(process.argv[3],JSON.stringify(result));
