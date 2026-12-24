# Cubee 预览宿主

[本地预览指南](https://cubeeai.github.io/cubee-product-tools/guide/preview) · [MIT 许可证](LICENSE)

工具自动从产品目录解析 `@cubee-slide/cubee-preview-host/preview.js`。将脚本作为普通浏览器脚本载入独立临时预览页面。调用 `await CubeePreview.mount(root, {manifest, card, detail, device, scenario, log})`，其中 detail 为验包后的 UTF-8 源码，device 为可选的模拟名称和遥测，scenario 默认 online。返回 setScenario、back 和 dispose。

只提供内存模拟能力。宿主必须先验证 ZIP 并隔离来源、网络、持久存储和原生 Bridge，再启动调试脚本。模拟会话不会向平台提交版本或申请生产授权。

2.1.0 提供卡片、详情、设置和信息四个预览入口。支持产品导出的 deviceInfo 和 pages，复用 SDK 的页面查找与读取范围。设置页也能进入设备信息和已注册子页。模拟数据可提供 deviceId、name、productKey、model、access 和 telemetry。没有测量值的属性不会一律填零。系统导航和真实设备操作只在本地模拟。
