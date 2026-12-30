import { requestClient } from '#/api/request';

export function getCatalogApplyListApi(param: any) {
  return requestClient.get('/catalogAccess/findPending', {
    params: param,
  });
}

export function getCatalogApplyCountApi(param?: any) {
  return requestClient.get('/catalogAccess/pendingCount', {
    params: param,
  });
}

export function approveCatalogApplyApi(data: any) {
  return requestClient.post('/catalogAccess/approve', data);
}

export function rejectCatalogApplyApi(data: any) {
  return requestClient.post('/catalogAccess/reject', data);
}
