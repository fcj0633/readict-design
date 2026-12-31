import { test } from 'node:test';
import assert from 'node:assert/strict';
import { columnPage } from '../paging.mjs';

test('125% 缩放回翻第一章，距最后一列不足一像素仍显示第 14 页', () => {
  assert.equal(columnPage({ page: 13, total: 14 }, 10893.599609375, 838), 14);
});
test('容忍每个整页边界两侧的亚像素误差，不提前标记末页', () => {
  for (const width of [343, 824, 838]) {
    for (let page = 1; page <= 25; page++) {
      for (const drift of [-0.8, 0, 0.4]) {
        assert.equal(columnPage({ page: 1, total: 25 }, (page - 1) * width + drift, width), page);
      }
    }
  }
});
test('布局尚未就绪沿用引擎页码，单页和视口回弹不越界', () => {
  assert.equal(columnPage({ page: 4, total: 9 }, 0, 0), 4);
  assert.equal(columnPage({ page: 1, total: 1 }, 824, 824), 1);
  assert.equal(columnPage({ page: 1, total: 9 }, -810, 824), 1);
});
