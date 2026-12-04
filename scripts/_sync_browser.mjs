import assert from 'node:assert/strict';

export const syncActionResult = /^(操作已完成。|正在准备预览|预览已就绪|已提交|正在恢复|已结束|结果待确认)$/;
export const syncOriginalRetained = '原同步操作已保留';

export function syncOperation(panel, status) {
  return panel.locator('section').filter({ has: panel.page().getByRole('heading', { name: `原同步操作：${status}`, exact: true }) });
}

export async function syncObjectRow(panel, object) {
  const rows = panel.locator('.sync-object');
  const keys = (await panel.locator('.sync-object ~ details > pre').textContent()).split('\n');
  const key = `${object.kind}:${object.id ?? ''}`;
  assert.equal(keys.length, await rows.count());
  const index = keys.indexOf(key);
  assert.ok(index >= 0, `Missing sync object: ${key}`);
  assert.equal(keys.lastIndexOf(key), index, `Duplicate sync object: ${key}`);
  return rows.nth(index);
}
