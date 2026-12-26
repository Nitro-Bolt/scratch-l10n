#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import locales from '../src/supported-locales.js';
import {blockPlaceholders, components, messageText, readJson, root} from '../lib/catalogs.js';
import allUsedIds from './tw-all-used-ids.json' with {type: 'json'};
import intentionalOverrides from './intentional-overrides.json' with {type: 'json'};

const outputDirectory = path.join(root, 'locales');
const usedIds = new Set(allUsedIds);
const turboWarp = readJson(path.join(root, 'turbowarp-translations.json'));

const readComponent = component => {
    const isBlocks = component === 'blocks';
    const editorDirectory = path.join(root, 'editor', component);
    const overridesDirectory = path.join(root, 'overrides', 'editor', component);
    const source = readJson(path.join(root, 'sources', component + '.json'));
    const upstreamEnglish = isBlocks ? {} : readJson(path.join(editorDirectory, 'en.json'));
    const replacements = intentionalOverrides[component] || {};

    return Object.fromEntries(Object.keys(locales).map(locale => {
        const scratch = isBlocks ? {} : readJson(path.join(editorDirectory, locale + '.json'));
        const messages = Object.fromEntries(Object.entries(scratch).filter(([id]) => usedIds.has(id)));

        if (component === 'interface') {
            Object.assign(messages, turboWarp[locale.toLowerCase()]);
        }
        if (locale === 'en') {
            for (const [id, value] of Object.entries(source)) {
                messages[id] = messageText(value);
            }
        }
        const overrides = readJson(path.join(overridesDirectory, locale + '.json'), true);
        for (const [id, message] of Object.entries(overrides)) {
            const english = messageText(source[id]);
            if (typeof english !== 'string' || typeof message !== 'string') continue;
            if (isBlocks && blockPlaceholders(message) !== blockPlaceholders(english)) continue;
            const replacesUpstream = isBlocks || Object.hasOwn(replacements, id) ||
                (Object.hasOwn(upstreamEnglish, id) && upstreamEnglish[id] !== english);
            if (locale !== 'en' && message === english && !replacesUpstream) continue;
            messages[id] = message;
        }
        return [locale, messages];
    }));
};

const catalogs = Object.fromEntries(components.map(component => [component, readComponent(component)]));
const editorMessages = Object.fromEntries(Object.keys(locales).map(locale => [locale, {
    ...catalogs['paint-editor'][locale],
    ...catalogs.extensions[locale],
    ...catalogs.interface[locale]
}]));

const writeCatalog = (name, messages) => {
    fs.writeFileSync(
        path.join(outputDirectory, name + '-msgs.js'),
        '// GENERATED FILE:\nexport default ' + JSON.stringify(messages, null, 2) + ';\n'
    );
};

fs.mkdirSync(outputDirectory, {recursive: true});
for (const [component, messages] of Object.entries(catalogs)) {
    writeCatalog(component, messages);
}
writeCatalog('editor', editorMessages);
