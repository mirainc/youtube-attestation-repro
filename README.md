# YouTube IFrame embed stops after ~45 s on Linux (onError 5)

A minimal reproduction using only YouTube's official IFrame Player API (`https://www.youtube.com/iframe_api`, `YT.Player`). There is no wrapper library and no modified player.

## The problem

Since 2026-12-02, the embedded player stops on some Linux clients after about 45 seconds of playback, then fires `onError` with code `5`.

- Between 1 in 4 and 1 in 2 fresh browser profiles are affected in our runs. The rest play normally.
- An affected profile stays affected, on every video.
- It reproduces in Google Chrome stable on Linux, so it is not specific to our runtime (Electron).

## What the stream shows

We read a field from each `googlevideo.com/videoplayback` response body: UMP part type 58, which we take to be `STREAM_PROTECTION_STATUS`. Its meaning is our inference; the user-visible symptom is `onError 5` at about 45 s.

| Profile | Status on each response | Result |
|---|---|---|
| Unaffected | `1` | Plays in full |
| Affected | `2` at first, then `3` with no media | Buffer runs out at about 45 s, then `onError 5` |

## Reproduce

### In a browser

Open **https://mirainc.github.io/youtube-attestation-repro/** in Google Chrome on Linux, in a fresh profile or a guest window. The page logs the player's events under the video. An affected session stops at about 45 s and logs `onError 5`; an unaffected one plays on. Try several fresh profiles, since only some are affected. It does not reproduce on macOS or Windows. Add `?v=<id>` to play another video.

The session's `cpn` (playback session ID) is shown as **CPN** in the player's right-click *Stats for nerds* panel.

### Scripted, with fresh profiles

Needs Docker. The images are `linux/amd64`.

    ./run.sh chrome 6      # Google Chrome stable on Linux, 6 fresh profiles
    ./run.sh electron 6    # Electron 28.1.2 (Chromium 120), our production runtime
    VIDEO=<id> ./run.sh    # any other public video (default: Q2CW9TZ81wo)
    PAGE=<url> ./run.sh    # another copy of index.html (default: the GitHub Pages one)

Each attempt plays the published `index.html` for 90 s with an empty browser profile and logs the `cpn` of each stream request. An affected attempt looks like this:

    == attempt 4: AFFECTED
    REPRO userAgent Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36
    REPRO stream response rn=1 cpn=r12veyXB7D66Yjct protectionStatus=2 mediaChunks=45
    REPRO start 2026-12-08T20:33:47.105Z
    ...
    REPRO stream response rn=10 cpn=r12veyXB7D66Yjct protectionStatus=2 mediaChunks=5
    REPRO stream response rn=11 cpn=r12veyXB7D66Yjct protectionStatus=3 mediaChunks=0
    ...
    REPRO stream response rn=19 cpn=r12veyXB7D66Yjct protectionStatus=3 mediaChunks=0
    REPRO 49.0s onError 5 currentTime 45.2
    ...
    == 1 of 4 fresh profiles affected

Across two Chrome runs on 2026-12-08, 4 of 10 fresh profiles stopped at 45–46 s.

**Where we ran it:** Docker on an Apple silicon Mac (amd64 under emulation), on an ordinary broadband connection, not a datacenter or VPN.

**About the automation:** `chrome/chrome.js` uses Puppeteer only to open a fresh profile per attempt and read response bodies. It drops Chrome's `--enable-automation` flag so the page is not marked as automated, because our production players are not automated.

## Files

| File | Purpose |
|---|---|
| `index.html` | The embed, published on GitHub Pages: `YT.Player` with `autoplay`, `mute` and `origin` set; logs state changes and errors on the page |
| `chrome/chrome.js` | Plays the published page in Google Chrome stable (not headless, under Xvfb) and prints each stream response's protection status |
| `main.js` | The same, in Electron 28.1.2 |
| `run.sh` | Runs N fresh profiles and counts the affected ones |

## What does not change the result

- The `youtube-nocookie.com` host
- A newer Chromium (Electron 33, Chromium 130)
- Software or hardware rendering
- Reloading the video where it stopped: an affected profile never gets past about 60 s
- Clearing cookies: the new profile can be affected again

## Production context

The same failure appears on physical Linux x86-64 signage players at customer sites, with no emulation or automation, where the embed runs on an HTTPS page. About a third of our players have been affected since 2026-12-02. The embed sends its page's HTTPS address as the `Referer`, with the default `strict-origin-when-cross-origin` policy.
