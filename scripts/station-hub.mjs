#!/usr/bin/env node

/**
 * Station Hub CLI — Tool Hyperlinks & Workspace Destination Manager
 *
 * Usage:
 *   node scripts/station-hub.mjs list [--json]
 *   node scripts/station-hub.mjs tags [--json]
 *   node scripts/station-hub.mjs search --tag <tag> [--json]
 *   node scripts/station-hub.mjs search --query <term> [--json]
 *   node scripts/station-hub.mjs get <id-or-label>
 *   node scripts/station-hub.mjs add --label "Name" --url "https://..." --tags "tag1,tag2" [--icon "🔗"]
 *   node scripts/station-hub.mjs remove --id <id>
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const tasksDir = path.join(rootDir, '.tasks');
const quicklinksFile = path.join(tasksDir, 'quicklinks.json');
const fallbackFile = path.join(rootDir, 'workspace_data', 'quicklinks.json');

function resolveQuicklinksPath() {
  if (fs.existsSync(quicklinksFile)) return quicklinksFile;
  if (fs.existsSync(fallbackFile)) return fallbackFile;
  return quicklinksFile;
}

function loadQuicklinks() {
  const target = resolveQuicklinksPath();
  if (fs.existsSync(target)) {
    try {
      const data = JSON.parse(fs.readFileSync(target, 'utf8'));
      if (Array.isArray(data.links)) return data;
      // Convert legacy flat object
      const converted = {
        links: Object.entries(data)
          .filter(([k]) => k !== 'customTitle' && k !== 'customUrl')
          .map(([k, v]) => ({
            id: `lnk-${k}`,
            label: k.charAt(0).toUpperCase() + k.slice(1),
            url: String(v),
            icon: '🔗',
            tags: [k.toLowerCase()],
            color: 'hover:border-neutral-400'
          }))
      };
      return converted;
    } catch (e) {
      console.error(`[station-hub] Error reading ${target}:`, e.message);
    }
  }
  return { links: [] };
}

function saveQuicklinks(data) {
  if (!fs.existsSync(tasksDir)) {
    fs.mkdirSync(tasksDir, { recursive: true });
  }
  fs.writeFileSync(quicklinksFile, JSON.stringify(data, null, 2), 'utf8');
  // Also keep workspace_data in sync
  try {
    const wsDataDir = path.join(rootDir, 'workspace_data');
    if (fs.existsSync(wsDataDir)) {
      fs.writeFileSync(fallbackFile, JSON.stringify(data, null, 2), 'utf8');
    }
  } catch {}
}

const args = process.argv.slice(2);
const isJson = args.includes('--json');

function parseFlags() {
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    }
  }
  return flags;
}

const command = args[0] || 'list';
const flags = parseFlags();

switch (command) {
  case 'list': {
    const data = loadQuicklinks();
    if (isJson) {
      console.log(JSON.stringify(data.links, null, 2));
    } else {
      console.log(`\n🔗 Station Hub Links (${data.links.length} total):\n`);
      data.links.forEach(l => {
        const tagStr = l.tags && l.tags.length > 0 ? l.tags.map(t => `#${t}`).join(' ') : '(no tags)';
        console.log(`  ${l.icon || '🔗'} [${l.id}] ${l.label}`);
        console.log(`     URL:  ${l.url}`);
        console.log(`     Tags: ${tagStr}\n`);
      });
    }
    break;
  }

  case 'tags': {
    const data = loadQuicklinks();
    const tagCounts = {};
    data.links.forEach(l => {
      (l.tags || []).forEach(t => {
        const normalized = t.toLowerCase();
        tagCounts[normalized] = (tagCounts[normalized] || 0) + 1;
      });
    });
    if (isJson) {
      console.log(JSON.stringify(tagCounts, null, 2));
    } else {
      console.log(`\n🏷️  Station Hub Tags (${Object.keys(tagCounts).length} unique):\n`);
      Object.entries(tagCounts)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .forEach(([tag, count]) => {
          console.log(`  #${tag.padEnd(16)} (${count} link${count > 1 ? 's' : ''})`);
        });
      console.log('');
    }
    break;
  }

  case 'search': {
    const data = loadQuicklinks();
    let matches = data.links;

    if (flags.tag) {
      const targetTag = flags.tag.toLowerCase().replace(/^#/, '');
      matches = matches.filter(l => (l.tags || []).some(t => t.toLowerCase() === targetTag || t.toLowerCase().includes(targetTag)));
    }

    if (flags.query) {
      const q = flags.query.toLowerCase();
      matches = matches.filter(l =>
        (l.label && l.label.toLowerCase().includes(q)) ||
        (l.url && l.url.toLowerCase().includes(q)) ||
        (l.tags && l.tags.some(t => t.toLowerCase().includes(q)))
      );
    }

    if (isJson) {
      console.log(JSON.stringify(matches, null, 2));
    } else {
      console.log(`\n🔍 Found ${matches.length} matching link(s):\n`);
      if (matches.length === 0) {
        console.log('  No matching links found.\n');
      } else {
        matches.forEach(l => {
          const tagStr = l.tags && l.tags.length > 0 ? l.tags.map(t => `#${t}`).join(' ') : '(no tags)';
          console.log(`  ${l.icon || '🔗'} [${l.id}] ${l.label}`);
          console.log(`     URL:  ${l.url}`);
          console.log(`     Tags: ${tagStr}\n`);
        });
      }
    }
    break;
  }

  case 'get': {
    const identifier = args[1] || flags.id || flags.label;
    if (!identifier) {
      console.error('[station-hub] Error: provide link ID or label (e.g. node scripts/station-hub.mjs get trello)');
      process.exit(1);
    }
    const data = loadQuicklinks();
    const idLower = identifier.toLowerCase();
    const found = data.links.find(l =>
      l.id.toLowerCase() === idLower ||
      l.label.toLowerCase() === idLower ||
      l.label.toLowerCase().includes(idLower)
    );
    if (!found) {
      console.error(`[station-hub] Link not found for: "${identifier}"`);
      process.exit(1);
    }
    if (isJson) {
      console.log(JSON.stringify(found, null, 2));
    } else {
      console.log(found.url);
    }
    break;
  }

  case 'add': {
    const label = flags.label || flags.name;
    const url = flags.url || flags.href;
    if (!label || !url) {
      console.error('[station-hub] Error: --label and --url are required.');
      console.error('Example: node scripts/station-hub.mjs add --label "GitHub" --url "https://github.com" --tags "code,git"');
      process.exit(1);
    }
    const rawTags = flags.tags || flags.tag || '';
    const tags = rawTags
      ? String(rawTags).split(',').map(t => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean)
      : [];

    const icon = flags.icon || '🔗';
    const color = flags.color || 'hover:border-neutral-400';

    const data = loadQuicklinks();
    const existingIdx = data.links.findIndex(l => l.label.toLowerCase() === label.toLowerCase());
    const id = flags.id || (existingIdx >= 0 ? data.links[existingIdx].id : `lnk-${Date.now().toString(36)}`);

    const newLink = { id, label, url, icon, tags, color };
    if (existingIdx >= 0) {
      data.links[existingIdx] = newLink;
    } else {
      data.links.push(newLink);
    }

    saveQuicklinks(data);
    console.log(`✅ Saved Station Hub link [${id}]: "${label}" (${url}) with tags: ${tags.map(t => `#${t}`).join(' ')}`);
    break;
  }

  case 'remove': {
    const id = flags.id || args[1];
    if (!id) {
      console.error('[station-hub] Error: provide link ID to remove (e.g. node scripts/station-hub.mjs remove --id lnk-custom)');
      process.exit(1);
    }
    const data = loadQuicklinks();
    const beforeCount = data.links.length;
    data.links = data.links.filter(l => l.id !== id && l.label.toLowerCase() !== id.toLowerCase());
    if (data.links.length === beforeCount) {
      console.warn(`[station-hub] No link found matching id: "${id}"`);
    } else {
      saveQuicklinks(data);
      console.log(`✅ Removed link [${id}] from Station Hub.`);
    }
    break;
  }

  case 'webhook': {
    const event = flags.event || flags.type || 'cli_event';
    const title = flags.title || flags.summary || 'Station Hub CLI Notification';
    const message = flags.message || flags.msg || flags.text || 'CLI trigger dispatched';
    let targetUrl = flags.url || flags.webhook || process.env.WEBHOOK_URL || process.env.STATION_HUB_WEBHOOK_URL;

    const webhookFile = path.join(tasksDir, 'webhook.json');
    if (!targetUrl && fs.existsSync(webhookFile)) {
      try {
        const conf = JSON.parse(fs.readFileSync(webhookFile, 'utf8'));
        if (conf.url && conf.enabled !== false) targetUrl = conf.url;
      } catch {}
    }

    if (!targetUrl) {
      console.error('[station-hub] Error: No webhook URL provided. Use --url <url>, set WEBHOOK_URL env, or configure in .tasks/webhook.json');
      process.exit(1);
    }

    console.log(`[station-hub] Sending webhook to: ${targetUrl}...`);
    try {
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event,
          title,
          message,
          timestamp: new Date().toISOString(),
          source: 'station-hub-cli'
        })
      });
      if (res.ok) {
        console.log(`✅ Webhook dispatched successfully! Status: ${res.status}`);
      } else {
        console.error(`❌ Webhook failed with status ${res.status}: ${res.statusText}`);
        process.exit(1);
      }
    } catch (e) {
      console.error(`❌ Webhook error: ${e.message}`);
      process.exit(1);
    }
    break;
  }

  default:
    console.log(`
Station Hub CLI — Quicklinks, Webhooks & External Tool Lookup

Commands:
  node scripts/station-hub.mjs list [--json]
  node scripts/station-hub.mjs tags [--json]
  node scripts/station-hub.mjs search --tag <tag> [--json]
  node scripts/station-hub.mjs search --query <term> [--json]
  node scripts/station-hub.mjs get <id-or-label>
  node scripts/station-hub.mjs add --label "..." --url "..." --tags "tag1,tag2" [--icon "🔗"]
  node scripts/station-hub.mjs remove --id <id>
  node scripts/station-hub.mjs webhook --event "Task Complete" --title "TASK-001 Done" [--url <url>]
`);
    break;
}
