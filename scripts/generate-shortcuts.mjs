#!/usr/bin/env node
// Generates unsigned iOS .shortcut plist files into public/shortcuts/.
// Run: node scripts/generate-shortcuts.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, '..', 'public', 'shortcuts');

const MENU_GROUP = '8F3A2B1C-1234-5678-9ABC-DEF012345678';

const esc = (s) =>
  String(s).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));

function plistValue(v, indent = 0) {
  const pad = '\t'.repeat(indent);
  if (typeof v === 'string') return `${pad}<string>${esc(v)}</string>`;
  if (typeof v === 'number') {
    return Number.isInteger(v)
      ? `${pad}<integer>${v}</integer>`
      : `${pad}<real>${v}</real>`;
  }
  if (typeof v === 'boolean') return `${pad}${v ? '<true/>' : '<false/>'}`;
  if (Array.isArray(v)) {
    if (v.length === 0) return `${pad}<array/>`;
    return `${pad}<array>\n${v.map((x) => plistValue(x, indent + 1)).join('\n')}\n${pad}</array>`;
  }
  if (v && typeof v === 'object') {
    const keys = Object.keys(v);
    if (keys.length === 0) return `${pad}<dict/>`;
    const inner = keys
      .map(
        (k) =>
          `${pad}\t<key>${esc(k)}</key>\n${plistValue(v[k], indent + 1)}`,
      )
      .join('\n');
    return `${pad}<dict>\n${inner}\n${pad}</dict>`;
  }
  throw new Error(`Unsupported plist value: ${v}`);
}

function action(identifier, parameters = {}) {
  return {
    WFWorkflowActionIdentifier: identifier,
    WFWorkflowActionParameters: parameters,
  };
}

function menuStart(prompt, items) {
  return action('is.workflow.actions.choosefrommenu', {
    GroupingIdentifier: MENU_GROUP,
    WFControlFlowMode: 0,
    WFMenuItems: items,
    WFMenuPrompt: prompt,
  });
}

function menuItem(title) {
  return action('is.workflow.actions.choosefrommenu', {
    GroupingIdentifier: MENU_GROUP,
    WFControlFlowMode: 1,
    WFMenuItemTitle: title,
  });
}

function menuEnd() {
  return action('is.workflow.actions.choosefrommenu', {
    GroupingIdentifier: MENU_GROUP,
    WFControlFlowMode: 2,
  });
}

function setDND(enabled) {
  return action('is.workflow.actions.dnd.set', { Enabled: enabled });
}

function recordAudio(seconds) {
  return action('is.workflow.actions.recordaudio', {
    WFRecordAudioActionAudioQuality: 'Normal',
    WFRecordAudioActionAudioStart: 'Automatically',
    WFRecordAudioActionAudioEnd: 'After',
    WFRecordAudioDuration: seconds,
  });
}

function notify(title, body) {
  return action('is.workflow.actions.notification', {
    WFNotificationActionTitle: title,
    WFNotificationActionBody: body,
    WFNotificationActionSound: true,
  });
}

function branch(minutes) {
  const seconds = minutes * 60;
  return [
    menuItem(`${minutes} minutes`),
    setDND(true),
    recordAudio(seconds),
    setDND(false),
    notify(
      'Recording finished',
      `Saved a ${minutes}-minute recording. Do Not Disturb has been turned off.`,
    ),
  ];
}

const actions = [
  menuStart('How long do you want to record?', [
    '30 minutes',
    '60 minutes',
    '90 minutes',
  ]),
  ...branch(30),
  ...branch(60),
  ...branch(90),
  menuEnd(),
];

const workflow = {
  WFWorkflowActions: actions,
  WFWorkflowClientVersion: '1146.10',
  WFWorkflowClientRelease: '2.2.2',
  WFWorkflowMinimumClientVersion: 900,
  WFWorkflowMinimumClientVersionString: '900',
  WFWorkflowIcon: {
    WFWorkflowIconStartColor: 463140863,
    WFWorkflowIconGlyphNumber: 59511,
  },
  WFWorkflowImportQuestions: [],
  WFWorkflowInputContentItemClasses: [
    'WFAppStoreAppContentItem',
    'WFArticleContentItem',
    'WFContactContentItem',
    'WFDateContentItem',
    'WFEmailAddressContentItem',
    'WFGenericFileContentItem',
    'WFImageContentItem',
    'WFiTunesProductContentItem',
    'WFLocationContentItem',
    'WFDCMapsLinkContentItem',
    'WFAVAssetContentItem',
    'WFPDFContentItem',
    'WFPhoneNumberContentItem',
    'WFRichTextContentItem',
    'WFSafariWebPageContentItem',
    'WFStringContentItem',
    'WFURLContentItem',
  ],
  WFWorkflowOutputContentItemClasses: [],
  WFWorkflowTypes: [],
};

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
${plistValue(workflow, 0)}
</plist>
`;

fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'focus-record.shortcut');
fs.writeFileSync(outFile, xml);
console.log(`Wrote ${path.relative(path.join(here, '..'), outFile)} (${xml.length} bytes)`);
