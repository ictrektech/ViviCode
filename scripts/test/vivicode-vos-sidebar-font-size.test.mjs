import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '../..');
const read = (relative) => readFile(join(root, relative), 'utf8');

// 侧栏里 VOS 主机这一项与同级项并排显示，字号必须落在同一档，否则它比旁边的入口明显偏大。
test('the VOS host row uses the same type step as the sibling sidebar entries', async () => {
  const row = (await read('packages/ui/src/project-sidebar/VosSidebar.tsx')).match(
    /const row = \{[\s\S]*?\} as const;/
  )?.[0] ?? '';
  assert.match(row, /fontSize:'var\(--text-ui-base\)'/);

  const styles = await read('packages/ui/src/styles.css');
  // 同级项用 text-ui-base 工具类，它解析到的就是这个变量。
  const theme = styles.match(/@theme\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
  assert.match(theme, /--text-ui-base:\s*var\(--ui-font-size\)/);
  assert.match(styles, /--ui-font-size:\s*14px/);

  const button = await read('packages/ui/src/components/ui/button.tsx');
  assert.match(button, /lg: "[^"]*text-ui-base/);
});
