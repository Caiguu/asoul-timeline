# A-SOUL Timeline Android 客户端

这是网站 `timeline.asoul.app` 的独立原生 Android 客户端，使用 Android 原生 Activity、View、Dialog 和网络组件实现，不依赖 WebView，也不修改 `android-app/` 数据库同步工具。

## 功能

- 动态时间线：加载网站 API 的最新动态、直播预约、话题、视频封面和图片
- 直播日历：月份切换、日期详情、近期直播和直播间跳转
- 正在直播：展示成员直播状态、标题和观看人数
- 关于页面：说明应用和网站功能
- 手机底部导航，平板侧边导航；根据屏幕宽度自动切换，支持横竖屏
- 图片按需加载，网络失败提供重试入口

## 构建与安装

```bash
cd android-client
ANDROID_SDK_ROOT="$HOME/Library/Android/sdk" gradle --offline assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell monkey -p app.asoul.timeline.client 1
```

应用包名为 `app.asoul.timeline.client`，与数据库同步工具 `android-app` 的包名完全不同。

## 网站同步关系

客户端运行时直接读取网站 API，因此网站数据库和 API 更新后，客户端刷新页面即可看到最新数据。仓库中的 GitHub Actions 会在网站、API、共享类型或客户端代码变化时构建该 APK，并上传为 Actions artifact，确保网站代码变化可以及时验证 Android 客户端。

应用当前使用的 API：`https://asoul-timeline-api.caiguu.workers.dev`
