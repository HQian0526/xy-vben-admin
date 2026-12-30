import { requestClient } from '#/api/request';

export function getCustomerRegionListApi(param: any) {
  return requestClient.get('/customerRegion/findCustomerRegion', {
    params: param,
  });
}

export function listCustomerRegionApi(param?: any) {
  return requestClient.get('/customerRegion/listCustomerRegion', {
    params: param,
  });
}

export function addCustomerRegionApi(data: any) {
  return requestClient.post('/customerRegion/addCustomerRegion', data);
}

export function editCustomerRegionApi(data: any) {
  return requestClient.put('/customerRegion/updateCustomerRegion', data);
}

export function deleteCustomerRegionApi(data: any) {
  return requestClient.delete('/customerRegion/deleteCustomerRegion', {
    data,
  });
}

export function importCustomersApi(data: { file: File; storeId?: string | number }) {
  return requestClient.upload('/customerProfile/importCustomers', data, {
    timeout: 120_000,
  });
}

export function downloadCustomerImportTemplateApi() {
  return requestClient.download('/customerProfile/importTemplate');
}

export function updateCustomerProfileApi(data: any) {
  return requestClient.put('/customerProfile/updateCustomer', data);
}

export function matchCustomerPhoneApi(param: { phone: string; storeId?: string | number }) {
  return requestClient.get('/customerProfile/matchPhone', {
    params: param,
  });
}

export function addCustomerApi(data: any) {
  return requestClient.post('/customerProfile/addCustomer', data);
}

export function getSupplierListApi(param: any) {
  return requestClient.get('/supplier/findSupplier', {
    params: param,
  });
}

export function addSupplierApi(data: any) {
  return requestClient.post('/supplier/addSupplier', data);
}

export function editSupplierApi(data: any) {
  return requestClient.put('/supplier/updateSupplier', data);
}

export function deleteSupplierApi(data: any) {
  return requestClient.delete('/supplier/deleteSupplier', {
    data,
  });
}

export function importSuppliersApi(data: { file: File; storeId?: string | number }) {
  return requestClient.upload('/supplier/importSuppliers', data, {
    timeout: 120_000,
  });
}

export function downloadSupplierImportTemplateApi() {
  return requestClient.download('/supplier/importTemplate');
}

export function saveSupplierInboundApi(data: any) {
  return requestClient.post('/supplier/saveInbound', data);
}

export function updateSupplierInboundApi(data: any) {
  return requestClient.put('/supplier/updateInbound', data);
}

export function getSupplierInboundListApi(param: any) {
  return requestClient.get('/supplier/findInbound', {
    params: param,
  });
}

export function getSupplierInboundDetailApi(param: any) {
  return requestClient.get('/supplier/inboundDetail', {
    params: param,
  });
}
