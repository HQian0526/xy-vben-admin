import { defineOverridesPreferences } from '@vben/preferences';

/**
 * @description 项目配置文件
 * 只需要覆盖项目中的一部分配置，不需要的配置不用覆盖，会自动使用默认配置
 * !!! 更改配置后请清空缓存，否则可能不生效
 */
export const overridesPreferences = defineOverridesPreferences({
  // overrides
  app: {
    name: '萤小铺',
    defaultHomePath: '/dashboard/index',
    enableCheckUpdates: false,
  },
  copyright: {
    companyName: '广州市星萤网络有限公司',
    enable: true,
    // 与系统首页/官网一致的备案信息
    icp: '粤ICP备2024284312号',
    icpLink: 'https://beian.miit.gov.cn/',
  },
});
