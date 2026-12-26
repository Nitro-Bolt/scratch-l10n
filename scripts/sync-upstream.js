#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';

const source = path.resolve(
    import.meta.dirname,
    '../../scratch-gui/src/lib/tw-translations/generated-translations.json'
);
const destination = path.resolve(import.meta.dirname, '../turbowarp-translations.json');

if (!fs.existsSync(source)) {
    throw new Error(`Cannot find TurboWarp translations at ${source}`);
}

const translations = JSON.parse(fs.readFileSync(source, 'utf8'));
fs.writeFileSync(destination, `${JSON.stringify(translations, null, 4)}\n`);
console.log(`Updated ${destination} from the local scratch-gui fork.`);
