import { requestClient } from '#/api/request';

export async function getNewcomerApi(params: any) {
  return requestClient.get('/mallGrowth/newcomer', { params });
}

export async function saveNewcomerApi(data: any) {
  return requestClient.put('/mallGrowth/newcomer', data);
}

export async function getShareRewardApi(params: any) {
  return requestClient.get('/mallGrowth/shareReward', { params });
}

export async function saveShareRewardApi(data: any) {
  return requestClient.put('/mallGrowth/shareReward', data);
}
