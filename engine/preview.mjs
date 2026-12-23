import { readFile } from 'node:fs/promises';
import { plan } from './core.mjs';
const a=JSON.parse(await readFile(process.argv[2] || 'config/example.json','utf8'));
const items=JSON.parse(await readFile(process.argv[3] || 'config/articles.example.json','utf8'));
console.log(JSON.stringify(plan(a,items),null,2));
