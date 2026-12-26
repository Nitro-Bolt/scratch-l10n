import fs from 'node:fs';
import path from 'node:path';
import parseMessage from 'format-message-parse';

export const root = path.join(import.meta.dirname, '..');
export const components = ['blocks', 'extensions', 'interface', 'paint-editor'];

export const readJson = (filename, optional = false) => {
    try {
        return JSON.parse(fs.readFileSync(filename, 'utf8'));
    } catch (error) {
        if (optional && error.code === 'ENOENT') return {};
        throw new Error('Could not read ' + filename, {cause: error});
    }
};

export const messageText = entry => typeof entry === 'string' ? entry : entry?.message;
export const blockPlaceholders = message => (message.match(/%\d+/g) || []).sort().join(',');

const icuPlaceholders = message => parseMessage(message.replace(/'/g, ''))
    .filter(Array.isArray)
    .map(([name]) => name)
    .sort()
    .join(',');

export const isValidTranslation = (component, translation, source) => {
    if (typeof translation !== 'string' || typeof source !== 'string') return false;
    try {
        const placeholders = component === 'blocks' ? blockPlaceholders : icuPlaceholders;
        return placeholders(translation) === placeholders(source);
    } catch {
        return false;
    }
};
