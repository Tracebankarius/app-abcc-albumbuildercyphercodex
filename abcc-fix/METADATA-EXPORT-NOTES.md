# ABCC: tag export, cover embedding and tag import

Written 16 Nov 2026, 3:30 PM AEST, on branch `metadata-export`. Nothing was deployed.

## What changed

New files:
- `server/audioTagWriter.ts`: the tag writer. It works out the file type from its first bytes. It writes the 8 fields and the cover into a NEW buffer using ffmpeg/ffprobe with `-c copy`, so the sound itself is not re-encoded. It also builds the WAV `id3 ` chunk (its own small ID3v2.4 writer).
- `server/vorbisCommentFix.ts`: fixes how ffmpeg 7 stores the comment. ffmpeg writes it as `TXXX:comment` in MP3 and as `DESCRIPTION` in FLAC/OGG, where players don't see it as the Comment. This file turns it into a real ID3 `COMM` frame and a real Vorbis `COMMENT=`. For OGG it rebuilds the header pages, renumbers them and recomputes the CRCs.
- `server/audioTagRoute.ts`: `POST /api/audio/tag` (signed-in users only) and `GET /api/audio/tag/status`. The form fields are `audio`, `tags` (JSON), `coverMode` (`keep` | `replace` | `remove`) and `cover`. It returns the tagged file as a download. Nothing is stored.
- `client/src/components/AudioTagPanel.tsx`: the panel shown after "Inspect audio file tags & cover".
- Tests: `server/audio-tag-roundtrip.test.ts`, `server/audio-tag-route.test.ts`, `server/audio-tag-preservation.test.ts`, `server/portable-release-zip-tags.test.ts`.
- `docs/metadata-export-screenshots/`: 4 screenshots of the real panel rendered in a headless Chrome.

Changed files:
- `client/src/lib/audioMetadata.ts`: import now reads the cover too (`skipCovers: false`). It returns:
  - `tags`: the 8 fields plus track total. `null` means the file has no such tag.
  - `titleSource`: `"tag"` or `"filename"`.
  - `tagFormats`: e.g. ID3v2.3, ID3v2.4, ID3v1, Vorbis comments, iTunes/MP4 atoms, RIFF INFO, APEv2.
  - `cover`: mime and bytes.
  - `pictureCount` and `warnings`.

  It also adds its own WAV truncation check. Two music-metadata 11.15 false alarms are filtered out: the WAV "Data chunk size exceeds file size" warning, which fires on every valid WAV, and zero ID3 padding being reported as an empty frame ID.
- `client/src/pages/AlbumStudio.tsx`: shows the panel after import. The status message now says which tag formats were found, and says when the title came from the filename rather than a tag.
- `server/portableReleaseZip.ts`: every audio file packaged into the release ZIP is now a tagged copy:
  - title = track title
  - artist = track metadata `artist`, else the release artist
  - album = album title
  - album artist = album metadata `albumArtist`, else the release artist
  - track n/total
  - year, genre and comment only if they are in the album/track metadata
  - the album artwork as cover, if it is JPEG or PNG

  README.txt lists which tracks were tagged and which were not, with the reason. The stored source media and manifest.json are not changed.
- `server/_core/index.ts`: registers the route (2 lines).

## How export works

Per track, in Album Studio:
1. Inspect a file. The panel shows what is really in it: the tag format and version, each field or "not in file", the embedded cover or "No cover art embedded", and any warnings.
2. The edit fields start with the file's own values. Nothing is invented. "Fill album, album artist and track number from this draft" is a button you press yourself.
3. Choose the cover: keep it, use a new JPEG/PNG, or remove it.
4. Press "Download tagged copy". The new file is named `<name> (ABCC tagged).<ext>`, and the original is never touched.

An empty field removes that tag. Fields you leave alone, and every other tag ffmpeg can read, are kept.

Release ZIP: this is automatic, as described above.

## Formats

| Format | Text fields | Cover |
|---|---|---|
| MP3 | ID3v2.4 (v2.3 sources are upgraded), comment in `COMM`. ID3v1 is re-written only if the source had one | APIC, front cover |
| FLAC | Vorbis comments (`TRACKNUMBER`/`TRACKTOTAL`, `DATE`, `COMMENT`, `ALBUMARTIST`) | PICTURE block |
| M4A / MP4 audio | iTunes atoms (`©nam ©ART ©alb aART trkn ©day ©gen ©cmt`) | `covr` |
| Raw AAC (.aac ADTS) | Can't hold tags, so it is re-wrapped losslessly into .m4a, then as above | `covr` |
| OGG Vorbis and Opus | Vorbis comments on the stream | METADATA_BLOCK_PICTURE |
| WAV | RIFF INFO: title, artist, album, year, genre, comment, track. All 8 fields + total also go in an `id3 ` chunk | Only in the `id3 ` chunk |

WAV plainly: RIFF INFO itself cannot carry album artist, track total, composer or a cover. ABCC puts those in an ID3 chunk inside the WAV. ffprobe, ExifTool, foobar2000, Mp3tag, Kid3 and music-metadata read that chunk, but Windows Explorer and some older players/DAWs ignore it. If people need the art to show everywhere, send them FLAC or M4A.

## Test results (real runs, 16 Nov 2026)

- `pnpm check` (tsc --noEmit): passes, 0 errors.
- `pnpm test`: **93 passed, 1 failed (94); 40 of 41 files passed.**
  - The one failure is `server/stripe-router.test.ts`, which already failed before this work: its expected message does not match the current "Creator checkout is not config…" wording. It was left alone because Stripe is out of bounds.
  - Baseline before this work was 73/74.
  - The 20 new tests all pass: roundtrip 16, route 2, preservation 1, ZIP 1.
- `vite build` of the client (to a temp folder): passes.
- The round trip, per format (MP3, FLAC, M4A, OGG Vorbis, Opus, WAV), does this:
  1. ffmpeg generates a 1 s sample with a title and a composer tag.
  2. ABCC exports with all 8 fields + a JPEG cover.
  3. Checks: the source bytes are unchanged; the decoded-audio md5 is identical and the file decodes with no errors; ffprobe reads all fields, 1 attached picture, and cover bytes whose sha256 equals the input cover; ExifTool 13.60 sees every text value and a picture; ABCC's own `inspectAudioFile` reads back exactly the same 9 values and identical cover bytes.
  - Also covered:
    - ID3v2.3 is upgraded to ID3v2.4, and both versions are reported correctly.
    - `keep` keeps untouched fields and the cover (FLAC, OGG).
    - `remove` removes the cover and an empty field clears the tag (M4A).
    - An untagged WAV shows every field as null, a filename-derived title and no cover.
    - A truncated WAV is flagged.
    - A non-audio file is refused.
    - ADTS AAC becomes .m4a with a PNG cover.
    - An MP3 PRIV frame, a custom `TXXX:ABCC_CUSTOM` (spelling kept) and a composer survive.
    - The ZIP's packaged MP3s carry the release tags + album cover, and README lists them.
- UI: the real `AudioTagPanel` + `inspectAudioFile` were rendered in headless Chrome against a local copy of the real tag route (sign-in stubbed for the harness only). The flow was: import an ID3v2.3 MP3 → fill from draft → add a comment and year → new cover → Download → re-import the downloaded file (shows ID3v2.4, cover, all fields) → import an untagged WAV ("No tags found", "not in file", filename note). See `docs/metadata-export-screenshots/`. The full Album Studio page was not opened, because it needs a signed-in owner and the database.

## Limits (honest)

- The server needs `ffmpeg` and `ffprobe` on PATH (tested with 7.1.5; override with `ABCC_FFMPEG_PATH` / `ABCC_FFPROBE_PATH`). Without them:
  - the route returns 503 with a plain message;
  - the ZIP still builds with untagged audio, and README says so.

  Whether the production host has ffmpeg has not been checked.
- Per-track export sends the file to the ABCC server. It is processed in a temp folder that is deleted straight away. The limits are 100 MB for audio and 10 MB for the cover.
- Only one picture (the front cover) is kept. Extra embedded pictures (back cover, artist photo) are dropped on export, and import warns when there are several.
- "Keep other tags" means everything ffmpeg can read and write back. Common tags, custom TXXX and PRIV were tested. Lyrics (USLT/SYLT), ReplayGain, MusicBrainz IDs and iTunes-only atoms were not tested and may be changed or dropped.
- Year is written as a 4-digit year. A full existing date is kept only if you don't change the year.
- Several genres are joined into one string with "; ".
- OGG comment fix works only for a single logical stream. For chained or multi-stream OGG the comment stays as DESCRIPTION, and a note says so.
- ZIP tagging was tested with a stubbed network fetch, not against real ABCC storage.
- I installed `node_modules` (~567 MB, gitignored) so the tests could run. It can be removed with `rm -rf node_modules` if disk is needed.

## Rollback

- `master` is untouched at `e5d8a72`, which is also tagged `pre-metadata-export-2026-11-16`.
- All of this work is one commit on branch `metadata-export`.
- To go back: `git checkout master`. To drop the work: `git branch -D metadata-export`.

## Next features for a true album builder (ranked, not built)

1. **Batch-tag a whole album:** one click writes every track's tags + cover from the draft, which is what an album builder is for.
2. **Validate before export:** catch a missing title or artist, duplicate or skipped track numbers, a cover that is too small or not square, and mixed formats before anyone receives the files.
3. **Disc number / disc total + composer + ISRC fields:** needed for double albums, royalties and distributor uploads.
4. **Rename files from tags** (`01 - Title.ext`): tracks sort and look right when handed over.
5. **Lyrics embedding** (USLT / LYRICS): ABCC already stores lyrics per track, so they could travel inside the file.
6. **M3U8 playlist + CUE sheet in the ZIP:** the album plays in order in any player.
7. **ReplayGain / loudness (EBU R128) analysis and tags:** keeps tracks at even volume without re-encoding.
8. **Cover art checks and resizing** (e.g. 1400–3000 px square JPEG): what Apple, Spotify and distributors require.
9. **Gapless info** (iTunSMPB / LAME header check): needed for albums whose songs flow into each other.
10. **Cover art auto-fetch from a source** (e.g. MusicBrainz Cover Art Archive): useful for imported back-catalogue, less so for his own new art.
