const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname)

// Native build output is never bundled, but without Watchman Metro still watches
// it with fs.watch. Gradle/CMake churn there (and `.cxx` paths near Windows'
// 260-char limit) makes fs.watch throw "UNKNOWN: unknown error, watch" and kills
// the dev server, so keep those folders out of the watcher.
const nativeBuildDirs = [/[\\/]android[\\/]\.gradle[\\/].*/, /[\\/]android[\\/]build[\\/].*/, /[\\/]android[\\/]app[\\/]build[\\/].*/, /[\\/]android[\\/]app[\\/]\.cxx[\\/].*/]
const existing = config.resolver.blockList
config.resolver.blockList = [...(Array.isArray(existing) ? existing : existing ? [existing] : []), ...nativeBuildDirs]

module.exports = withNativeWind(config, { input: './src/global.css', inlineRem: 16  })