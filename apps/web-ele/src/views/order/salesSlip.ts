import { formatDateTime } from '#/utils';

/**
 * 销售单打印（针式打印机）
 *
 * 现场：EPSON LQ-300KH，连续纸 241mm × 140mm（含走纸孔），可打约 203mm。
 * 预览里的纸必须是横的：宽 241、高 140，看起来是一张横纸。
 * 打印对话框必须选「纵向」：针式机「横向」会把内容转 90°，走纸方向就错了。
 */
const PAPER = {
  widthMm: 241,
  heightMm: 140,
  /** 左右走纸孔 + 打印机不可打印区，各留 19mm */
  sideMm: 19,
  /** 上下页边距 */
  edgeMm: 4,
};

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

export function salesSlipHtml(data: any) {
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
        <td class="barcode">${escapeHtml(item.barcode || '')}</td>
        <td class="name">${escapeHtml(name)}</td>
        <td>${escapeHtml(item.spec || '')}</td>
        <td>${qty}</td>
        <td>${money(item.price)}</td>
        <td>${slipLastPrice(item)}</td>
        <td>${money(item.amount)}</td>
        <td class="remark">${redeem ? '兑奖' : ''}</td>
      </tr>`;
    })
    .join('');
  const pickup = !String(data.address || '').trim();
  const customer = String(data.contact || '').trim() || '顾客';
  return `<!doctype html><html><head><meta charset="utf-8"><title>销售单 ${escapeHtml(data.orderNo)}</title>
<style>
  @page { size: ${PAPER.widthMm}mm ${PAPER.heightMm}mm; margin: 0; }
  html { margin: 0; padding: 0; }
  body {
    margin: 0;
    padding: ${PAPER.edgeMm}mm ${PAPER.sideMm}mm;
    font-family: "SimSun", "宋体", "Songti SC", serif;
    color: #000;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  h1 { text-align: center; letter-spacing: 0.4em; margin: 0 0 2mm; font-size: 22pt; font-weight: 700; }
  .slip-wrap { position: relative; }
  .meta { font-size: 12pt; line-height: 1.5; margin-bottom: 2mm; padding-right: 24mm; }
  .meta-grid {
    display: grid;
    grid-template-columns: max-content max-content minmax(0, 1fr);
    column-gap: 6mm;
    row-gap: 1mm;
  }
  .meta-grid > div { white-space: nowrap; }
  .meta-grid .addr { overflow: hidden; text-overflow: ellipsis; }
  /* 针式打印机按点成像：1px 细线会被打成虚线，所以线宽用 mm，颜色用纯黑 */
  table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 12pt; border: 0.4mm solid #000; }
  th, td {
    border: 0.4mm solid #000;
    border-style: solid;
    padding: 1.2mm 1.6mm;
    text-align: center;
    line-height: 1.35;
    word-break: break-all;
  }
  th { font-size: 11pt; font-weight: 700; white-space: nowrap; }
  td.name, td.remark { text-align: left; }
  td.barcode { white-space: nowrap; word-break: keep-all; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  .sum { display: flex; justify-content: space-between; border: 0.4mm solid #000; border-style: solid; border-top: none; padding: 1.2mm 2mm; font-size: 12pt; }
  .note { margin-top: 2mm; font-size: 10.5pt; line-height: 1.5; }
  .sign { display: flex; justify-content: space-between; margin-top: 3mm; font-size: 12pt; }
  .qr-row { position: absolute; top: 0; right: 0; display: flex; justify-content: flex-end; gap: 4mm; }
  .qr-item { width: 20mm; text-align: center; font-size: 8pt; line-height: 1.2; }
  .qr-item img { width: 20mm; height: 20mm; display: block; margin: 0 auto 1mm; object-fit: contain; }
</style></head><body>
  <div class="slip-wrap">
  <h1>销售单(测试)</h1>
  <div class="meta">
    <div class="meta-grid">
      <div>客户名称：${escapeHtml(customer)}${pickup ? '（自取）' : ''}</div>
      <div>日期：${escapeHtml(formatTime(data.paidTime))}</div>
      <div>门店：主兴配送</div>
      <div>单号：${escapeHtml(slipOrderTail(data.orderNo))}</div>
      <div>电话：${escapeHtml(data.contact || '')}</div>
      <div class="addr">送货地址：${escapeHtml(pickup ? '自取' : data.address)}</div>
    </div>
  </div>
  ${qrBlock(data)}
  </div>
  ${items.some((item: any) => item?.redeemItemId) ? '<div class="note">本单含兑奖商品，请核验瓶盖后再交货。</div>' : ''}
  <table>
    <colgroup>
      <col style="width: 10mm">
      <col style="width: 30mm">
      <col>
      <col style="width: 12mm">
      <col style="width: 10mm">
      <col style="width: 15mm">
      <col style="width: 18mm">
      <col style="width: 16mm">
      <col style="width: 15mm">
    </colgroup>
    <thead>
      <tr>
        <th>序</th><th>条码</th><th>商品名称</th><th>规格</th><th>数量</th><th>单价</th><th>上次售价</th><th>金额</th><th>备注</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="sum">
    <span>总件数：${totalQty}</span>
    <span>优惠金额：${money(data.discountAmount)}</span>
  </div>
  <div class="sum">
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
