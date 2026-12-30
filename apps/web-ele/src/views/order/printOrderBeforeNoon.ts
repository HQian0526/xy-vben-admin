import { formatDateTime } from '#/utils';

/**
 * 销售单打印 · 中午前的版本（备份保留）
 *
 * 页面尺寸按 A4 横向，现场针式打印机 241mm 纸上会被浏览器缩放，字偏小。
 * 现在线上使用的是 ./salesSlip.ts（按纸实际尺寸出图）。
 * 需要回退时，把 printOrder.ts 里的 salesSlipHtml 换回这里的 salesSlipHtmlBeforeNoon。
 */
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

function formatTime(value: unknown) {
  return formatDateTime(value);
}

function slipOrderTail(value: unknown) {
  const text = String(value ?? '').trim();
  return text.length > 6 ? text.slice(-6) : text;
}

function slipLastPrice(item: any) {
  const value = item?.lastPrice ?? item?.price;
  if (value === null || value === undefined || value === '') {
    return '';
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return '';
  }
  return num.toFixed(2);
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

export function salesSlipHtmlBeforeNoon(data: any) {
  const items = Array.isArray(data.items) ? data.items : [];
  let totalQty = 0;
  const rows = items
    .map((item: any, index: number) => {
      const qty = Number(item.quantity || 0);
      totalQty += qty;
      const redeem = !!item?.redeemItemId;
      const name = redeem
        ? `【兑奖】${item.productName || ''}`
        : item.productName;
      return `<tr>
        <td>${index + 1}</td>
        <td>${escapeHtml(item.barcode || '')}</td>
        <td class="name">${escapeHtml(name)}</td>
        <td>${escapeHtml(item.spec || '')}</td>
        <td>${qty}</td>
        <td>${money(item.price)}</td>
        <td>${slipLastPrice(item)}</td>
        <td>${money(item.amount)}</td>
        <td>${redeem ? '兑奖' : ''}</td>
      </tr>`;
    })
    .join('');
  const pickup = !String(data.address || '').trim();
  const customer = String(data.contact || '').trim() || '顾客';
  return `<!doctype html><html><head><meta charset="utf-8"><title>销售单 ${escapeHtml(data.orderNo)}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  body { font-family: "Songti SC", "SimSun", serif; color: #111; margin: 0; }
  h1 { text-align: center; letter-spacing: 12px; margin: 0 0 8px; font-size: 26px; }
  .slip-wrap { position: relative; }
  .meta { font-size: 16px; margin-bottom: 8px; }
  .meta-grid { display: grid; grid-template-columns: auto auto 1fr; gap: 4px 24px; }
  .meta-grid > div { white-space: nowrap; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 15px; }
  th, td { border: 1px solid #333; padding: 0; text-align: center; }
  td.name { text-align: left; }
  th:nth-child(1), td:nth-child(1) { width: 24px; }
  th:nth-child(2), td:nth-child(2) { width: 100px; white-space: nowrap; }
  th:nth-child(4), td:nth-child(4) { width: 42px; white-space: nowrap; }
  th:nth-child(5), td:nth-child(5) { width: 34px; white-space: nowrap; }
  th:nth-child(6), td:nth-child(6),
  th:nth-child(8), td:nth-child(8) { width: 50px; white-space: nowrap; }
  th:nth-child(7), td:nth-child(7) { width: 62px; white-space: nowrap; }
  th:nth-child(9), td:nth-child(9) { width: 116px; }
  td:nth-child(9) { text-align: left; }
  .sum { display: flex; justify-content: space-between; border: 1px solid #333; border-top: none; padding: 6px; font-size: 16px; }
  .sum-qty { padding: 0 6px; }
  .sum-pay { padding: 3px 6px; }
  .note { margin-top: 8px; font-size: 14px; line-height: 1.6; }
  .sign { display: flex; justify-content: space-between; margin-top: 10px; font-size: 16px; }
  .qr-row { position: absolute; top: 0; right: 0; display: flex; justify-content: flex-end; gap: 8px; }
  .qr-item { width: 56px; text-align: center; font-size: 10px; line-height: 1.2; }
  .qr-item img { width: 56px; height: 56px; display: block; margin: 0 auto 2px; }
</style></head><body>
  <div class="slip-wrap">
  <h1>销售单</h1>
  <div class="meta">
    <div class="meta-grid">
      <div>客户名称：${escapeHtml(customer)}${pickup ? '（自取）' : ''}</div>
      <div>日期：${escapeHtml(formatTime(data.paidTime))}</div>
      <div>门店：主兴配送</div>
      <div>单号：${escapeHtml(slipOrderTail(data.orderNo))}</div>
      <div>电话：${escapeHtml(data.contact || '')}</div>
      <div>送货地址：${escapeHtml(pickup ? '自取' : data.address)}</div>
    </div>
  </div>
  ${qrBlock(data)}
  </div>
  ${items.some((item: any) => item?.redeemItemId) ? '<div class="note">本单含兑奖商品，请核验瓶盖后再交货。</div>' : ''}
  <table>
    <thead>
      <tr>
        <th>序</th><th>条码</th><th>商品名称</th><th>规格</th><th>数量</th><th>单价</th><th>上次售价</th><th>金额</th><th>备注</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="sum sum-qty">
    <span>总件：${totalQty}</span>
    <span>优惠金额：${money(data.discountAmount)}</span>
  </div>
  <div class="sum sum-pay">
    <span>总金额大写：${escapeHtml(rmbUpper(data.payAmount))}</span>
    <span>总金额：${money(data.payAmount)}</span>
  </div>
  <div class="note">
    备注：1. 货物验收清楚，如有出错，请于24小时内来电告知，逾期后果自负！<br>
    ${data.remark ? `订单备注：${escapeHtml(data.remark)}<br>` : ''}
    ${data.businessHours ? `营业时间：${escapeHtml(data.businessHours)}&emsp;` : ''}
    ${data.storePhone ? `投诉电话：${escapeHtml(data.storePhone)}` : ''}
  </div>
  <div class="sign">
    <span>制单人：${escapeHtml(data.makerName || '')}</span><span>点货人：</span><span>送货人：</span><span>收款人：</span>
  </div>
</body></html>`;
}

function qrBlock(data: any) {
  const pay = String(data?.payQrUrl || '').trim();
  const store = String(data?.storeQrUrl || '').trim();
  if (!pay && !store) {
    return '';
  }
  const payHtml = pay
    ? `<div class="qr-item"><img src="${escapeHtml(pay)}" alt="扫码支付"><div>扫码支付</div></div>`
    : '';
  const storeHtml = store
    ? `<div class="qr-item"><img src="${escapeHtml(store)}" alt="门店小程序"><div>门店小程序</div></div>`
    : '';
  return `<div class="qr-row">${payHtml}${storeHtml}</div>`;
}
