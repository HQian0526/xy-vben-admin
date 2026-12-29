import { requestClient } from '#/api/request';

export async function getMallRedeemListApi(param: any) {
  return requestClient.get('/mallRedeem/findMallRedeem', {
    params: param,
  });
}

export async function getMallCheckoutRedeemListApi(param: any) {
  return requestClient.get('/mallRedeem/findCheckoutRedeem', {
    params: param,
  });
}

export async function addMallRedeemApi(data: any) {
  return requestClient.post('/mallRedeem/addMallRedeem', data);
}

export async function editMallRedeemApi(data: any) {
  return requestClient.put('/mallRedeem/updateMallRedeem', data);
}

export async function deleteMallRedeemApi(data: any) {
  return requestClient.delete('/mallRedeem/deleteMallRedeem', {
    data,
  });
}

export async function getMallRedeemApplyListApi(param: any) {
  return requestClient.get('/mallRedeem/findRedeemApply', {
    params: param,
  });
}

export async function confirmMallRedeemApplyApi(data: any) {
  return requestClient.post('/mallRedeem/confirmRedeemApply', data);
}

export async function rejectMallRedeemApplyApi(data: any) {
  return requestClient.post('/mallRedeem/rejectRedeemApply', data);
}
