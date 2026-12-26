#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import {txGetResourceStatistics, txPull} from '../lib/transifex.js';
import locales, {localeMap} from '../src/supported-locales.js';
import {batchMap} from '../lib/batch.js';
import {isValidTranslation, messageText, readJson, root} from '../lib/catalogs.js';

const [project, resource, destination] = process.argv.slice(2);
if (!project || !resource || !destination) {
    throw new Error('Usage: node scripts/tx-pull-editor.js project resource output-directory');
}

const outputDirectory = path.resolve(destination);
const source = readJson(path.join(root, 'sources', resource + '.json'));
const available = await txGetResourceStatistics(project, resource);
const requests = Object.keys(locales).filter(locale => locale !== 'en').map(locale => ({
    locale,
    txLocale: [localeMap[locale], locale].find(code => code && Object.hasOwn(available, code))
})).filter(({txLocale}) => txLocale);

const results = await batchMap(requests, 36, async ({locale, txLocale}) => {
    const remote = await txPull(project, resource, txLocale, 'reviewed');
    const translations = {};
    for (const [id, value] of Object.entries(remote)) {
        if (!Object.hasOwn(source, id)) continue;
        const message = messageText(value);
        if (!isValidTranslation(resource, message, messageText(source[id]))) {
            console.warn(locale + ':' + id + ' has invalid placeholders');
            continue;
        }
        translations[id] = message;
    }
    return {locale, translations};
});

fs.mkdirSync(outputDirectory, {recursive: true});
for (const {locale, translations} of results) {
    fs.writeFileSync(path.join(outputDirectory, locale + '.json'), JSON.stringify(translations, null, 4) + '\n');
}
