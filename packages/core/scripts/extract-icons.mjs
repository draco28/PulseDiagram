import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ICONS_DIR = '/Volumes/master_ssd/projects/pulse_diagram/node_modules/lucide-static/icons';

// Map our icon IDs to lucide file names
const MAPPING = {
  server: 'server',
  database: 'database',
  queue: 'layers',
  cache: 'hard-drive',
  container: 'box',
  cloud: 'cloud',
  gateway: 'router',
  storage: 'archive',
  api: 'globe',
  webhook: 'webhook',
  connector: 'plug',
  stream: 'activity',
  agent: 'bot',
  brain: 'brain',
  model: 'brain-circuit',
  prompt: 'message-square',
  graph: 'network',
  table: 'table',
  document: 'file-text',
  search: 'search',
  chart: 'bar-chart-3',
  lock: 'lock',
  key: 'key',
  config: 'settings',
  shield: 'shield',
  cpu: 'cpu',
  timer: 'clock',
  trigger: 'zap',
  workflow: 'git-branch',
  filter: 'filter',
  user: 'user',
  dashboard: 'layout-dashboard',
  terminal: 'terminal',
  mobile: 'smartphone',
  notification: 'bell',
  folder: 'folder',
  link: 'link',
  flag: 'flag',
  tool: 'wrench',
};

const extracted = {};
const missing = [];

for (const [id, fileName] of Object.entries(MAPPING)) {
  const path = join(ICONS_DIR, `${fileName}.svg`);
  if (!existsSync(path)) {
    missing.push(`${id} -> ${fileName}.svg`);
    continue;
  }
  const raw = readFileSync(path, 'utf-8');
  // Extract inner content: everything between <svg ...> and </svg>
  const match = raw.match(/<svg[^>]*>([\s\S]*?)<\/svg>/);
  if (!match) {
    missing.push(`${id} (no svg match)`);
    continue;
  }
  // Normalise whitespace: strip outer newlines and collapse runs of whitespace
  const inner = match[1].trim().replace(/\s+/g, ' ');
  extracted[id] = inner;
}

if (missing.length > 0) {
  console.error('MISSING:', missing);
  process.exit(1);
}

console.log(`Extracted ${Object.keys(extracted).length} icons`);
// Write as JSON for inspection
writeFileSync('/tmp/extracted-icons.json', JSON.stringify(extracted, null, 2));
