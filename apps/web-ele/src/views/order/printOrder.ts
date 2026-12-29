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

function formatTime(value: unknown) {
  return formatDateTime(value);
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

function payWay(channel: unknown) {
  const value = Number(channel);
  if (value === 2) return '余额';
  if (value === 3) return '无需支付';
  if (value === 4) return '收钱吧';
  return '微信';
}

function ticketHtml(data: any) {
  const items = Array.isArray(data.items) ? data.items : [];
  const rows = items
    .map((item: any) => {
      const name = item?.redeemItemId ? `【兑奖】${item.productName || ''}` : item.productName;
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

function salesSlipHtml(data: any) {
  const items = Array.isArray(data.items) ? data.items : [];
  let totalQty = 0;
  const rows = items
    .map((item: any, index: number) => {
      const qty = Number(item.quantity || 0);
      totalQty += qty;
      const redeem = !!item?.redeemItemId;
      const name = redeem ? `【兑奖】${item.productName || ''}` : item.productName;
      return `<tr>
        <td>${index + 1}</td>
        <td>${escapeHtml(item.barcode || '')}</td>
        <td class="name">${escapeHtml(name)}</td>
        <td>${escapeHtml(item.spec || '')}</td>
        <td>${qty}</td>
        <td>${money(item.price)}</td>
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
  .meta { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px 16px; font-size: 14px; margin-bottom: 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border: 1px solid #333; padding: 4px 6px; text-align: center; }
  td.name { text-align: left; }
  .sum { display: flex; justify-content: space-between; border: 1px solid #333; border-top: none; padding: 6px; font-size: 14px; }
  .note { margin-top: 8px; font-size: 12px; line-height: 1.6; }
  .sign { display: flex; justify-content: space-between; margin-top: 10px; font-size: 14px; }
  .qr-row { display: flex; justify-content: flex-end; gap: 28px; margin-top: 16px; }
  .qr-item { text-align: center; font-size: 12px; }
  .qr-item img { width: 108px; height: 108px; display: block; margin: 0 auto 4px; }
</style></head><body>
  <h1>销售单</h1>
  <div class="meta">
    <div>客户名称：${escapeHtml(customer)}${pickup ? '（自取）' : ''}</div>
    <div>单号：${escapeHtml(data.orderNo)}</div>
    <div>日期：${escapeHtml(formatTime(data.paidTime))}</div>
    <div>送货地址：${escapeHtml(pickup ? '自取' : data.address)}</div>
    <div>联系电话：${escapeHtml(data.contact || '')}</div>
    <div>门店：${escapeHtml(data.storeName || '')}</div>
  </div>
  ${items.some((item: any) => item?.redeemItemId) ? '<div class="note">本单含兑奖商品，请核验瓶盖后再交货。</div>' : ''}
  <table>
    <thead>
      <tr>
        <th>序号</th><th>条码</th><th>商品名称</th><th>规格</th><th>数量</th><th>单价</th><th>金额</th><th>备注</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="sum">
    <span>总件：${totalQty}</span>
    <span>优惠金额：${money(data.discountAmount)}</span>
    <span>总金额：${money(data.payAmount)}</span>
  </div>
  <div class="sum">总金额大写：${escapeHtml(rmbUpper(data.payAmount))}</div>
  <div class="note">
    备注：1. 货物验收清楚，如有出错，请于24小时内来电告知，逾期后果自负！<br>
    ${data.remark ? `订单备注：${escapeHtml(data.remark)}<br>` : ''}
    ${data.businessHours ? `营业时间：${escapeHtml(data.businessHours)}　` : ''}
    ${data.storePhone ? `投诉电话：${escapeHtml(data.storePhone)}` : ''}
  </div>
  <div class="sign">
    <span>制单人：${escapeHtml(data.makerName || '')}</span><span>点货人：</span><span>送货人：</span><span>收款人：</span>
  </div>
  ${qrBlock(data)}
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

export function openOrderPrint(data: any) {
  const html = Number(data?.orderPrintType) === 2 ? salesSlipHtml(data) : ticketHtml(data);
  const win = window.open('', '_blank');
  if (!win) {
    return false;
  }
  win.document.open();
  win.document.write(html);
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
