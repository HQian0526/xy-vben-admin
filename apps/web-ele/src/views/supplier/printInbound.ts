import { formatDateTime } from '#/utils';

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function money(value: unknown) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) {
    return '0.00';
  }
  return num.toFixed(2);
}

function qtyText(value: unknown) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) {
    return '0';
  }
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
}

function rmbUpper(value: unknown) {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) {
    return '';
  }
  const digits = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
  const units = ['', '拾', '佰', '仟'];
  const groups = ['', '万', '亿'];
  const fen = Math.round(Math.abs(amount) * 100);
  const yuan = Math.floor(fen / 100);
  const jiao = Math.floor((fen % 100) / 10);
  const cent = fen % 10;
  let text = '';
  if (yuan === 0) {
    text = '零元';
  } else {
    const raw = String(yuan);
    let zeroPending = false;
    for (let i = 0; i < raw.length; i += 1) {
      const digit = Number(raw[i]);
      const pos = raw.length - i - 1;
      const group = Math.floor(pos / 4);
      const unit = pos % 4;
      if (digit === 0) {
        zeroPending = text.length > 0;
        if (unit === 0 && group > 0) {
          text += groups[group];
        }
        continue;
      }
      if (zeroPending) {
        text += '零';
        zeroPending = false;
      }
      text += `${digits[digit]}${units[unit]}`;
      if (unit === 0 && group > 0) {
        text += groups[group];
      }
    }
    text += '元';
  }
  if (jiao === 0 && cent === 0) {
    text += '整';
  } else {
    if (jiao > 0) {
      text += `${digits[jiao]}角`;
    } else if (cent > 0) {
      text += '零';
    }
    if (cent > 0) {
      text += `${digits[cent]}分`;
    }
  }
  return amount < 0 ? `负${text}` : text;
}

const PAGE_SIZE = 10;

export function inboundSlipHtml(data: any) {
  const items = Array.isArray(data?.items) ? data.items : [];
  const pages: any[][] = [];
  for (let i = 0; i < items.length; i += PAGE_SIZE) {
    pages.push(items.slice(i, i + PAGE_SIZE));
  }
  if (!pages.length) {
    pages.push([]);
  }
  const pageCount = pages.length;
  const body = pages
    .map((pageItems, pageIndex) => {
      const rows = pageItems
        .map((item: any, index: number) => {
          const seq = pageIndex * PAGE_SIZE + index + 1;
          const unit = item.quantityUnit || '件';
          return `<tr>
            <td>${seq}</td>
            <td>${escapeHtml(item.barcode || '')}</td>
            <td class="name">${escapeHtml(item.goodsName || '')}</td>
            <td>${escapeHtml(item.spec || '')}</td>
            <td>${escapeHtml(item.pieceCount ?? '')}</td>
            <td>${escapeHtml(qtyText(item.quantity))}${escapeHtml(unit)}</td>
            <td>${money(item.unitPrice)}</td>
            <td>${money(item.amount)}</td>
            <td>${escapeHtml(item.remark || '')}</td>
          </tr>`;
        })
        .join('');
      return `<section class="page">
        <h1>验收入库单</h1>
        <div class="meta-grid">
          <div>供应商名称：${escapeHtml(data.supplierName || '')}</div>
          <div>打印日期：${escapeHtml(formatDateTime(data.createdTime))}</div>
          <div>单号：${escapeHtml(data.inboundNo || '')}</div>
          <div>供应商地址：${escapeHtml(data.supplierAddress || '')}</div>
          <div>供应商电话：${escapeHtml(data.supplierPhone || '')}</div>
          <div>第${pageIndex + 1}页，共${pageCount}页</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>序</th><th>商品条码</th><th>品名</th><th>规格</th><th>件数</th><th>数量</th><th>单价</th><th>金额</th><th>备注</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="sum">
          <span>总金额大写：${escapeHtml(rmbUpper(data.amountTotal))}</span>
          <span>总件数：${escapeHtml(data.pieceTotal ?? 0)}　总数量：${escapeHtml(qtyText(data.qtyTotal))}</span>
          <span>金额小写：${money(data.amountTotal)}</span>
        </div>
        <div class="sign">
          <span>制单人：${escapeHtml(data.makerName || '')}</span>
          <span>收货人：</span>
        </div>
      </section>`;
    })
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>验收入库单 ${escapeHtml(data.inboundNo || '')}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  body { font-family: "Songti SC", "SimSun", serif; color: #111; margin: 0; }
  h1 { text-align: center; letter-spacing: 12px; margin: 0 0 8px; font-size: 26px; }
  .page { page-break-after: always; }
  .page:last-child { page-break-after: auto; }
  .meta-grid { display: grid; grid-template-columns: auto auto 1fr; gap: 4px 24px; font-size: 16px; margin-bottom: 8px; }
  .meta-grid > div { white-space: nowrap; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 15px; }
  th, td { border: 1px solid #333; padding: 0; text-align: center; }
  td.name { text-align: left; }
  th:nth-child(1), td:nth-child(1) { width: 28px; }
  th:nth-child(2), td:nth-child(2) { width: 120px; white-space: nowrap; }
  th:nth-child(4), td:nth-child(4) { width: 48px; white-space: nowrap; }
  th:nth-child(5), td:nth-child(5) { width: 40px; }
  th:nth-child(6), td:nth-child(6) { width: 56px; white-space: nowrap; }
  th:nth-child(7), td:nth-child(7),
  th:nth-child(8), td:nth-child(8) { width: 64px; white-space: nowrap; }
  th:nth-child(9), td:nth-child(9) { width: 72px; }
  .sum { display: flex; justify-content: space-between; border: 1px solid #333; border-top: none; padding: 3px 6px; font-size: 16px; }
  .sign { display: flex; justify-content: space-between; margin-top: 10px; font-size: 16px; }
</style></head><body>${body}</body></html>`;
}

export function openInboundPrint(data: any) {
  const win = window.open('', '_blank');
  if (!win) {
    return false;
  }
  win.document.open();
  win.document.write(inboundSlipHtml(data));
  win.document.close();
  win.focus();
  win.onload = () => {
    win.print();
  };
  setTimeout(() => {
    win.print();
  }, 300);
  return true;
}
