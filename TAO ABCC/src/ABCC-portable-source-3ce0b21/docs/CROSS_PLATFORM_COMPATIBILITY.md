# ABCC Cross-Platform Compatibility

## Supported delivery model

ABCC is one responsive web application. It is designed to run in current desktop browsers on PC, Android browsers, and Safari or supported browsers on iPhone and iPad. On capable platforms, the browser can install ABCC as a web app with the ABCC icon; installation does not require a separate Manus account or a native App Store package.

| Platform | Intended ABCC use | Installation route | Important boundary |
|---|---|---|---|
| PC — Chrome, Edge, other Chromium browsers | Browser app or installed desktop web app | Browser install prompt/menu | A final HTTPS owner domain and a complete manifest are required for promotion. |
| PC — Safari on macOS | Browser app or Add to Dock web app | Safari **File → Add to Dock** where available | Browser support varies; the normal web app remains available. |
| Android | Browser app or installed web app with ABCC icon | Browser install prompt/menu | Chromium browsers can use ABCC’s in-page install action when the browser provides the install event. |
| iPhone / iPad | Browser app or Home Screen web app | Browser Share menu → **Add to Home Screen** | Apple browsers do not provide the Chromium `beforeinstallprompt` event, so ABCC must show a clear manual instruction instead of a false automated prompt. |

## Implementation status

ABCC already provides a responsive React interface, a web manifest, a service-worker shell, `display: "standalone"`, and the approved monogram as its application icon. Its landing-page **Install ABCC** control invokes the browser-managed prompt when the platform supplies one; otherwise it explains that installation is done through the browser menu. This deliberately handles iPhone/iPad honestly.

The final independent deployment must serve ABCC over HTTPS and supply at least valid 192×192 and 512×512 PNG icon declarations in the manifest. Chromium browsers use manifest name/short name, icon, start URL, and display information when assessing installability; a service worker supports offline behaviour but is not itself a universal installability requirement.[1] The app must continue to work as a normal website where an installation route is unavailable.[1]

## Validation before autonomous launch

| Check | PC | Android | iPhone / iPad |
|---|---|---|---|
| Responsive landing and public release | Current Chrome/Edge desktop | Current Chrome or Samsung Internet | Current Safari |
| Creator library and Studio touch layout | Browser window at 375 px and 768 px | Physical touch interaction | Physical touch interaction |
| Audio playback and share flow | Current desktop browser | Current mobile browser | Safari / Web Share sheet |
| Install flow | Browser install prompt or menu | Browser install prompt or menu | Share → Add to Home Screen |
| Independent account recovery | Owner-controlled final domain | Owner-controlled final domain | Owner-controlled final domain |

> A PWA icon and Home Screen install make ABCC conveniently launchable, but they do not make it a separate native binary. The autonomous requirement is met by owner-controlled source, hosting, database, storage, authentication, email, payment, and domain—not by a specific app-store wrapper.

## References

[1]: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable "MDN: Making PWAs installable"
[2]: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest "MDN: Web application manifest"
[3]: https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios "Apple Support: Turn a website into an app in Safari on iPhone"
