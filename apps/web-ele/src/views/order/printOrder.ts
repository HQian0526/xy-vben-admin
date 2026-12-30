import { formatDateTime } from '#/utils';

import { salesSlipHtml } from './salesSlip';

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

function payWay(channel: unknown) {
  const value = Number(channel);
  if (value === 2) return '余额';
  if (value === 3) return '无需支付';
  if (value === 4) return '收钱吧';
  if (value === 5) return '现金';
  if (value === 6) return '个人微信';
  if (value === 7) return '个人支付宝';
  if (value === 8) return '其他';
  return '微信';
}

function ticketHtml(data: any) {
  const items = Array.isArray(data.items) ? data.items : [];
  const rows = items
    .map((item: any) => {
      const name = item?.redeemItemId
        ? `【兑奖】${item.productName || ''}`
        : item.productName;
      return `<div class="line"><span>${escapeHtml(name)}</span><span>x${escapeHtml(item.quantity)} ${money(item.amount)}</span></div>`;
    })
    .join('');
  const delivery =
    Number(data.deliveryFee) > 0
      ? `<div>配送费：${money(data.deliveryFee)}</div>`
      : '';
  const discount =
    Number(data.discountAmount) > 0
      ? `<div>优惠：-${money(data.discountAmount)}</div>`
      : '';
  return `<!doctype html><html><head><meta charset="utf-8"><title>小票 ${escapeHtml(data.orderNo)}</title>
<style>
  body { font-family: sans-serif; color: #111; margin: 16px; }
  h1 { text-align: center; font-size: 20px; margin: 0 0 12px; }
  .line { display: flex; justify-content: space-between; gap: 12px; margin: 4px 0; }
  .muted { color: #333; }
  hr { border: none; border-top: 1px dashed #999; }
</style></head><body>
  <h1>${escapeHtml(data.storeName || '店铺订单')}</h1>
  <div>时间：${escapeHtml(formatTime(data.paidTime))}</div>
  <div>订单：${escapeHtml(data.orderNo)}</div>
  ${items.some((item: any) => item?.redeemItemId) ? '<div>本单含兑奖商品，请核验瓶盖</div>' : ''}
  <hr>
  ${rows}
  <hr>
  <div>商品金额：${money(data.goodsAmount)}</div>
  ${delivery}
  ${discount}
  <div><b>实付：${money(data.payAmount)} ${payWay(data.payChannel)}</b></div>
  ${data.contact ? `<div>电话：${escapeHtml(data.contact)}</div>` : ''}
  ${data.address ? `<div>地址：${escapeHtml(data.address)}</div>` : ''}
  ${data.remark ? `<div>备注：${escapeHtml(data.remark)}</div>` : ''}
</body></html>`;
}

export function openOrderPrint(data: any) {
  const html =
    Number(data?.orderPrintType) === 2 ? salesSlipHtml(data) : ticketHtml(data);
  const win = window.open('', '_blank');
  if (!win) {
    return false;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.addEventListener('load', () => {
    win.print();
  });
  setTimeout(() => {
    win.print();
  }, 300);
  return true;
}
