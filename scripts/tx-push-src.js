#!/usr/bin/env node

import {readJson} from '../lib/catalogs.js';
import {txPush, txCreateResource} from '../lib/transifex.js';

const [project, resource, filename] = process.argv.slice(2);
if (!project || !resource || !filename) {
    throw new Error('Usage: node scripts/tx-push-src.js project resource english-json-file');
}

const sourceStrings = readJson(filename);
try {
    await txPush(project, resource, sourceStrings);
} catch (error) {
    if (error.statusCode !== 404 && error.response?.statusCode !== 404) throw error;
    await txCreateResource(project, {
        slug: resource,
        name: resource,
        i18nType: resource === 'blocks' ? 'KEYVALUEJSON' : 'CHROME',
        sourceStrings
    });
}
