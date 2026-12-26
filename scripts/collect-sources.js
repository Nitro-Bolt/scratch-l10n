#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import {parse} from '@babel/parser';
import {messageText, readJson, root} from '../lib/catalogs.js';
import intentionalOverrides from './intentional-overrides.json' with {type: 'json'};

const workspace = path.dirname(root);
const sourcePath = component => path.join(root, 'sources', component + '.json');

const literal = node => {
    if (node?.type === 'StringLiteral') return node.value;
    if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
        return node.quasis[0].value.cooked;
    }
    return undefined;
};

const propertyName = key => key?.type === 'Identifier' ? key.name : literal(key);

const objectFields = node => Object.fromEntries(
    (node?.properties || []).filter(property => property.type === 'ObjectProperty')
        .map(property => [propertyName(property.key), literal(property.value)])
);

const addMessage = (messages, {id, defaultMessage, default: vmMessage, description}) => {
    const message = defaultMessage ?? vmMessage;
    if (typeof id !== 'string' || typeof message !== 'string') return;
    messages[id] = description ? {message, description} : {message};
};

const visit = (node, callback) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
        for (const child of node) visit(child, callback);
        return;
    }
    if (typeof node.type !== 'string') return;
    callback(node);
    for (const child of Object.values(node)) visit(child, callback);
};

export const extractMessages = (source, blocks = false) => {
    const messages = {};
    const {program} = parse(source, {sourceType: 'unambiguous', plugins: ['jsx']});

    visit(program, node => {
        if (blocks) {
            const left = node.left;
            const object = left?.object;
            const value = literal(node.right);
            if (node.type === 'AssignmentExpression' && left?.type === 'MemberExpression' &&
                object?.type === 'MemberExpression' && object.object?.name === 'Blockly' &&
                object.property?.name === 'Msg' && typeof value === 'string') {
                messages[propertyName(left.property)] = value;
            }
        } else if (node.type === 'CallExpression') {
            const name = node.callee.name ?? node.callee.property?.name;
            if (name === 'defineMessages') {
                for (const entry of node.arguments[0]?.properties || []) {
                    addMessage(messages, objectFields(entry.value));
                }
            } else if (['defineMessage', 'formatMessage', 'maybeFormatMessage'].includes(name)) {
                addMessage(messages, objectFields(node.arguments[0]));
            }
        } else if (node.type === 'JSXOpeningElement' && node.name.name === 'FormattedMessage') {
            const fields = Object.fromEntries(node.attributes
                .filter(attribute => attribute.type === 'JSXAttribute')
                .map(({name, value}) => [name.name, literal(value?.expression ?? value)]));
            addMessage(messages, fields);
        }
    });
    return messages;
};

const collect = (repo, component) => {
    const directory = path.join(workspace, repo, 'src');
    const files = fs.globSync('**/*.{js,jsx}', {cwd: directory}).sort();
    if (!files.length) throw new Error('No source files in ' + directory);

    const messages = {};
    for (const file of files) {
        const filename = path.join(directory, file);
        try {
            Object.assign(messages, extractMessages(fs.readFileSync(filename, 'utf8')));
        } catch (error) {
            throw new Error('Could not extract messages from ' + filename, {cause: error});
        }
    }

    const upstream = readJson(path.join(root, 'editor', component, 'en.json'));
    const replacements = intentionalOverrides[component] || {};
    const additions = Object.fromEntries(Object.entries(messages).filter(([id, value]) => {
        if (id.startsWith('tw.')) return Object.hasOwn(replacements, id);
        if (component === 'interface') return id.startsWith('nb.');
        return id.startsWith('nb.') || upstream[id] !== messageText(value);
    }));
    return {...additions, ...replacements};
};

const collectBlocks = () => {
    const filename = path.join(workspace, 'scratch-blocks', 'msg', 'messages.js');
    const extracted = extractMessages(fs.readFileSync(filename, 'utf8'), true);
    // Scratch Blocks owns the base catalog. Refresh only the NitroBolt IDs tracked here.
    const messages = readJson(sourcePath('blocks'));
    for (const id of Object.keys(messages)) {
        if (Object.hasOwn(extracted, id)) messages[id] = extracted[id];
    }
    return messages;
};

if (import.meta.main) {
    const sources = {
        blocks: collectBlocks(),
        extensions: collect('scratch-vm', 'extensions'),
        'paint-editor': collect('scratch-paint', 'paint-editor'),
        interface: collect('scratch-gui', 'interface')
    };

    for (const [component, messages] of Object.entries(sources)) {
        const sorted = Object.fromEntries(Object.keys(messages).sort().map(id => [id, messages[id]]));
        fs.writeFileSync(sourcePath(component), JSON.stringify(sorted, null, 2) + '\n');
        console.log(component + ': ' + Object.keys(sorted).length + ' strings');
    }
}
