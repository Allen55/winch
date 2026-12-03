# Assets that are not under the MIT License

Winch's source code is MIT licensed (see [LICENSE](LICENSE)).

## The Mochi crew bot characters (removed)

The upstream wmux project ships bot characters called the "Mochi crew". Their
artwork, character designs and motion are Copyright (c) 2026 openwong2kim, all
rights reserved, and upstream does not license them for use in forks.

Winch does not include them. The files that held them
(`src/renderer/components/Room/mochiCharacters.tsx` and `botAvatar.css`) were
deleted, and the default bot avatars are now original geometric marks
(`botMarks.tsx` and `botMark.css`) released under the MIT License with the rest
of this repository.

If you merge changes from upstream wmux, do not bring those two files back.

Assets contributed by others under their own licence are listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and keep that licence.
