import { requestClient } from '#/api/request';

/** 分页查询分类下的品牌 */
export async function getStoreBrandApi(param: any) {
  return requestClient.get('/storeBrand/findBrand', {
    params: param,
  });
}

/** 销售报表品牌树：分类为一级，品牌为二级 */
export async function getStoreBrandTreeApi(param?: any) {
  return requestClient.get('/storeBrand/reportTree', {
    params: param,
  });
}

/** 新增品牌 */
export async function addStoreBrandApi(data: any) {
  return requestClient.post('/storeBrand/addBrand', data);
}

/** 修改品牌 */
export async function updateStoreBrandApi(data: any) {
  return requestClient.put('/storeBrand/updateBrand', data);
}

/** 删除品牌，需先清掉该品牌下的仓库货品 */
export async function deleteStoreBrandApi(data: { id: string | number }) {
  return requestClient.delete('/storeBrand/deleteBrand', {
    data,
  });
}
