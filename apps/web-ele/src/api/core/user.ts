import type { UserInfo } from '@vben/types';

import { requestClient } from '#/api/request';

/**
 * 获取用户信息
 */
export async function getUserInfoApi() {
  return requestClient.get<UserInfo>('/user/getUserInfo');
  // return requestClient.get<UserInfo>('/user/info');
}

/**
 * 商家切换当前经营门店
 */
export async function switchStoreApi(data: { lastStoreId: number | string }) {
  return requestClient.put('/user/switchStore', data);
}

/**
 * 当前账号可切换的门店。商家只有名下门店，管理员是全部门店。
 */
export async function getSwitchableStoresApi() {
  return requestClient.get('/user/switchableStores');
}

/**
 * 获取用户列表
 */
export async function getUserListApi(param: any) {
  return requestClient.get('/user/findUser', {
    params: param,
  });
}

/**
 * 新增
 */
export async function addUserApi(data: any) {
  return requestClient.post('/user/addUser', data);
}

/**
 * 编辑
 */
export async function editUserApi(data: any) {
  return requestClient.put('/user/updateUser', data);
}

/**
 * 删除
 */
export async function deleteUserApi(data: any) {
  return requestClient.delete('/user/deleteUser', {
    data,
  });
}

/**
 * 重置密码
 */
export async function resetPasswordApi(data: any) {
  return requestClient.post('/user/resetPassword', data);
}

/**
 * 修改当前登录用户密码
 */
export async function changePasswordApi(data: any) {
  return requestClient.post('/user/changePassword', data);
}

/**
 * 店铺顾客列表（已进店且未拉黑）
 */
export async function getCustomerListApi(param: any) {
  return requestClient.get('/user/findCustomer', {
    params: param,
  });
}
