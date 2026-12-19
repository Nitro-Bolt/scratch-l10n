#!/usr/bin/env node

import fs from 'node:fs';
import pathUtil from 'node:path';
import locales from '../src/supported-locales.js';
import allUsedIds from './tw-all-used-ids.json' with {type: 'json'};

const root = pathUtil.join(import.meta.dirname, '..');
const outputDirectory = pathUtil.join(root, 'locales');
const usedIds = new Set(allUsedIds);
const missingLocales = [];

const readComponent = component => {
    const result = {};
    for (const locale of Object.keys(locales)) {
        try {
            const messages = JSON.parse(
                fs.readFileSync(pathUtil.join(root, 'editor', component, `${locale}.json`), 'utf8')
            );
            for (const id of Object.keys(messages)) {
                if (!usedIds.has(id)) {
                    delete messages[id];
                }
            }
            result[locale] = messages;
        } catch (e) {
            missingLocales.push(`${component}:${locale}`);
        }
    }
    return result;
};

const editorMessages = {};
for (const component of ['interface', 'extensions', 'paint-editor']) {
    for (const [locale, messages] of Object.entries(readComponent(component))) {
        editorMessages[locale] ??= {};
        for (const [id, message] of Object.entries(messages)) {
            if (!Object.hasOwn(editorMessages[locale], id)) {
                editorMessages[locale][id] = message;
            }
        }
    }
}

fs.rmSync(outputDirectory, {recursive: true, force: true});
fs.mkdirSync(outputDirectory);
fs.writeFileSync(
    pathUtil.join(outputDirectory, 'editor-msgs.js'),
    `// GENERATED FILE:\nexport default ${JSON.stringify(editorMessages, null, 2)};\n`
);

if (missingLocales.length > 0) {
    console.log(`missing locales:\n${missingLocales.join('\n')}`);
    process.exit(1);
}
