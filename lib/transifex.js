/**
 * @fileoverview
 * Utilities for interfacing with Transifex API 3.
 */

import fs from 'node:fs';
import pathUtil from 'node:path';
import {transifexApi} from '@transifex/api';
import YAML from 'yaml';

const ORG_NAME = 'nitrobolt';
const SOURCE_LOCALE = 'en';

const tokenFile = pathUtil.join(import.meta.dirname, '..', '.tx_token');
const txToken = process.env.TX_TOKEN || (fs.existsSync(tokenFile) ? fs.readFileSync(tokenFile, 'utf-8').trim() : '');
if (!txToken) {
    throw new Error('TX_TOKEN is not defined and .tx_token does not exist.');
}
transifexApi.setup({
    auth: txToken
});

/**
 * Creates a download event for a specific project, resource, and locale.
 * @param {string} projectSlug - project slug (for example,  "scratch-editor")
 * @param {string} resourceSlug - resource slug (for example,  "blocks")
 * @param {string} localeCode - language code (for example,  "ko")
 * @param {string} mode - translation status of strings to include
 * @returns {Promise<string>} - id of the created download event
 */
const downloadResource = async function (projectSlug, resourceSlug, localeCode, mode = 'default') {
    const resource = {
        data: {
            id: `o:${ORG_NAME}:p:${projectSlug}:r:${resourceSlug}`,
            type: 'resources'
        }
    };

    // if locale is English, create a download event of the source file
    if (localeCode === SOURCE_LOCALE) {
        return await transifexApi.ResourceStringsAsyncDownload.download({
            resource
        });
    }

    const language = {
        data: {
            id: `l:${localeCode}`,
            type: 'languages'
        }
    };

    // if locale is not English, create a download event of the translation file
    return await transifexApi.ResourceTranslationsAsyncDownload.download({
        mode,
        resource,
        language
    });
};

/**
 * Pulls a translation json from transifex, for a specific project, resource, and locale.
 * @param {string} project - project slug (for example,  "scratch-editor")
 * @param {string} resource - resource slug (for example,  "blocks")
 * @param {string} locale - language code (for example,  "ko")
 * @param {string} mode - translation status of strings to include
 * @returns {Promise<object>} - JSON object of translated resource strings (or, of the original resourse
 * strings, if the local is the source language)
 */
const txPull = async function (project, resource, locale, mode = 'default') {
    const url = await downloadResource(project, resource, locale, mode);
    for (let i = 0; i < 5; i++) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP status ${response.status}`);
            }
            // YAML is a superset of JSON, so this will work for JSON files too.
            return YAML.parse(await response.text());
        } catch (e) {
            process.stdout.write(`got ${e.message}, retrying after ${i + 1} failed attempt(s)\n`);
        }
    }
    throw Error('failed to pull after 5 retries');
};

/**
 * Uploads English source strings to a resource in transifex
 * @param {string} project - project slug (for example,  "scratch-editor")
 * @param {string} resource - resource slug (for example,  "blocks")
 * @param {object} sourceStrings - json of source strings
 */
const txPush = async function (project, resource, sourceStrings) {
    const resourceObj = {
        data: {
            id: `o:${ORG_NAME}:p:${project}:r:${resource}`,
            type: 'resources'
        }
    };

    await transifexApi.ResourceStringsAsyncUpload.upload({
        resource: resourceObj,
        content: JSON.stringify(sourceStrings)
    });
};

/**
 * Fetch statistics about how much a resource has been translated into each known language.
 * @param {string} project Transifex project slug
 * @param {string} resource Transifex resource slug
 * @returns {Promise<Record<string, number>>} Map of Transifex language code to number of translated strings.
 */
const txGetResourceStatistics = async (project, resource) => {
    const iterator = transifexApi.resource_language_stats.filter({
        project: `o:${ORG_NAME}:p:${project}`,
        resource: `o:${ORG_NAME}:p:${project}:r:${resource}`
    }).all();
    const locales = {};
    for await (const languageData of iterator) {
        const localeCode = languageData.id.match(/\bl:([\w\d-]+)/)[1];
        const translatedStrings = languageData.attributes.translated_strings;
        locales[localeCode] = translatedStrings;
    }
    const sortedLocales = {};
    for (const locale of Object.keys(locales).sort()) {
        sortedLocales[locale] = locales[locale];
    }
    return sortedLocales;
};

const txCreateResource = async (projectSlug, {slug, name, i18nType, sourceStrings}) => {
    await transifexApi.Resource.create({
        attributes: {slug, name},
        relationships: {
            i18n_format: {data: {id: i18nType, type: 'i18n_formats'}},
            project: {data: {id: `o:${ORG_NAME}:p:${projectSlug}`, type: 'projects'}}
        }
    });
    await txPush(projectSlug, slug, sourceStrings);
};

export {
    txPull,
    txPush,
    txGetResourceStatistics,
    txCreateResource
};
