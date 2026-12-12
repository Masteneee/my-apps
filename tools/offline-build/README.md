# offline-build

Checks that media-log, study-tools or wellbeing-app build on a computer with no internet, such as the cloud machine Claude works on.

```sh
cd apps/media-log
sh ../../tools/offline-build/build.sh
```

The build normally downloads Google Fonts. `fonts-mock.js` answers those downloads with a blank placeholder font, so the build can go on and check our own code (types, imports, every page). The pages it makes have no real font, so use it only to check. The script deletes that build (the `.next` folder) when it ends, so it can never be deployed by mistake. On your own PC, plain `npm run build` is still the real test.
