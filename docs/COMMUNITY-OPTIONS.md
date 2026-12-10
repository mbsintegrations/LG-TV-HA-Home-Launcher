# Optional cards, palettes and older-TV settings

These options are being integrated for 0.7. They are off by default and do not require changing an existing layout.

## Card slots

The launcher still has three information-card slots. Select and order visible slots in Home cards; hiding a slot preserves its settings.

| Slot | Default | Optional replacement |
| --- | --- | --- |
| Temperatures | Selected room sensors | One physical HDMI preview, HDMI 1–4 |
| Appliances & status | Selected status entities | Calendar |
| Energy | Configured energy layout | One HA image or camera still |

A replacement does not add another slot. Replaced temperature/energy entities are not subscribed; their saved settings return when the replacement is disabled.

### Still image

Choose an image.* or camera.* entity and a title in Home cards. This displays the HA entity picture, not RTSP or continuous video. The TV only accepts a matching HA-origin image/camera proxy URL. It never gives its bearer token to an external image host. A missing or failed image shows a placeholder.

Use a small JPEG/PNG/WebP snapshot appropriate for a card, ideally below 500 KB and no larger than 1280×720. The wizard proxy accepts only image responses and caps them at 8 MiB; that proxy cap is not a TV-side decoder limit. Avoid animated GIFs and large camera snapshots on older TVs. Image refreshes follow selected entity updates while visible; this is not a video frame-rate control.

The local live preview requires the current setup session and selected entity. Disconnecting or changing the profile invalidates an in-flight response. Credentials stay in the local setup process. Sample mode uses fictional artwork.

### HDMI preview (experimental)

Choose one physical input and label. The desktop configurator shows a placeholder; only a TV opens the webOS external-input video surface. Selecting the card opens the input full-screen. Preview resources are released while hidden, during a dialog, and before launching an app. Errors fall back to a placeholder.

The contributor reported this in a custom layout on a rooted 2016 TV; stock layouts have desktop coverage only. Firmware, decoder limits and protected HDMI content can prevent embedding. The video requests mute, but actual audio/input behaviour must be checked on the target model. Disable it if it interferes with playback. It is not a camera-streaming feature.

Implementation reference: [webOS Homebrew input embedding](https://www.webosbrew.org/pages/web-development).

## Day/night palettes

Your normal Color Palette is the daytime appearance. Choose an optional Night palette under Your space. Both use the same layout, backgrounds and card settings. Custom uses your existing custom-colour fields, including optional Outline; there is one custom-colour set, not separate day/night custom sets.

A valid selected sun entity takes priority. When HA is offline, a saved sunrise/sunset plan can be used until it expires, but only for the same HA address and sun entity. Otherwise Day from / Night from use the profile time zone. Leave the sun entity blank to use fixed hours exclusively. Changes are checked on each 10-second clock tick as well as HA updates, without reloading the launcher. Old TVs may have limited time-zone support; check the displayed clock.

## Older-TV options

- **Keep launcher in memory:** optional, off by default. Calls the available PalmSystem keepAlive API while visible, with two bounded startup retries. It does not open or foreground apps. It can reduce reload time but retains RAM and does not prevent the TV reclaiming memory.
- **LG Home fallback TV:** optional HA media_player entity in Apps & inputs. Only after a failed native LG Home launch from the tile, send the HOME remote button through webostv.button. Requires the LG integration and ordinary device-control permission; no admin account is required. No command is sent when disconnected or the TV is unavailable/off. It does not change the helper's physical long-press path on models without com.webos.app.home.
- **Helper hidden launch:** launchHidden is requested for native startup and its single bounded retry. No delayed foreground launcher reopen is added. A model that ignores the hidden flag still needs separate investigation.

The 43UH610V-ZB report covers a rooted TV with a contributor's modified 0.6 layout: firmware 05.70.50, webOS 3.4.3 Lite / SDK 3.4.0, Chromium 38. Keep-alive improvements were contributor observations; initial install, standby and reboot acceptance remain pending. The contributor removed the helper after a black-screen problem. This is not a stock 0.7/helper compatibility claim.

## Standby automation alternative

The original [startup blueprint](../blueprints/home-on-startup.yaml) remains unchanged. TVs that spend standby in unavailable may use [armed standby](../blueprints/home-on-startup-armed.yaml) instead.

1. Create a dedicated Toggle helper in HA; do not reuse an existing household control.
2. Import the alternative blueprint and select that helper, TV and exact launcher source name.
3. Disable the previous launcher startup automation, then enable this alternative.
4. Check TV history and test standby, short off/on glitches, HA restart and sustained playback.

After at least 60 seconds off/unavailable (configurable), the helper arms. A subsequent on state consumes it once, waits for settling and up to 30 seconds for the Home source, then selects Home if still appropriate. Attribute-only updates do not restart it. An unavailable → off → on transition retains an already armed flag. HA restart clears old authorization and requires a fresh sustained standby observation. Unknown states clear it. A long network outage can still resemble standby: this alternative is opt-in, not a way to distinguish physical power with certainty. It never powers on the TV or retries selection.

## Example with both optional cards

![Night palette with HDMI placeholder and a sample still-image card](images/screenshots/community-cards-07.jpg)

Desktop sample data: HDMI is a placeholder here, and the still image is a local illustration. Real HDMI rendering requires a compatible TV; the image card reads the selected HA entity.

## Day/night setup

![Configurator day/night settings and night preview](images/screenshots/configurator-day-night-07.jpg)

The main palette remains your daytime choice. Choose an optional night palette, Sun entity and fallback hours in Your space.
