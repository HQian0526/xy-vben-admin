import { requestClient } from '#/api/request';

export async function getMallSeckillListApi(param: any) {
  return requestClient.get('/mallSeckill/findMallSeckill', {
    params: param,
  });
}

export async function addMallSeckillApi(data: any) {
  return requestClient.post('/mallSeckill/addMallSeckill', data);
}

export async function editMallSeckillApi(data: any) {
  return requestClient.put('/mallSeckill/updateMallSeckill', data);
}

export async function deleteMallSeckillApi(data: any) {
  return requestClient.delete('/mallSeckill/deleteMallSeckill', {
    data,
  });
}
