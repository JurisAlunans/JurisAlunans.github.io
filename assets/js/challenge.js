// The page a challenge link opens. The game packs a challenge (or an answer
// to one) into the letters after the # (its lib/challenges/challenge_code.dart
// says how): this reads just enough of it to show which fruit is waiting,
// and opens the game with all of it. Nothing is sent anywhere.
(() => {
  const page = document.querySelector('.challenge');
  if (!page) return;
  const part = (name) => page.querySelector(`[data-challenge="${name}"]`);
  const say = (texts) => {
    for (const [name, text] of Object.entries(texts)) part(name).textContent = text;
  };

  // The game's fruits, by the names its links hash (the Fruit enum).
  const fruits = {
    apple: 'Apple',
    orange: 'Orange',
    pear: 'Pear',
    lemon: 'Lemon',
    coconut: 'Coconut',
    watermelon: 'Watermelon',
    cherry: 'Cherry',
    pomegranate: 'Pomegranate',
    kiwi: 'Kiwi',
    banana: 'Banana',
    grapes: 'Grapes',
    strawberry: 'Strawberry',
    pineapple: 'Pineapple',
  };
  const app = 'com.jurisalunans.fruitdungeon';

  const code = (location.hash.match(/^#([A-Za-z0-9_-]{8,})/) || [])[1];
  if (!code) {
    // No challenge in the link: what challenges are.
    say({
      kind: 'Fruit Dungeon',
      title: 'Challenge a friend',
      text:
        'Win a run, then send your winning fruit to a friend, from the end of the run or ' +
        'from Challenges in the lobby. Their winning fruits take it on, and when they send ' +
        'theirs back, you watch the very bout they saw.',
      hint: '',
      get: "It's free.",
    });
    part('note').hidden = true;
    return;
  }

  const ua = navigator.userAgent;
  const android = /Android/i.test(ua);
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

  // The way into the game. On Android, an intent link: Chrome opens the game,
  // or its page on Google Play if it isn't there. On an iPhone, the game's own
  // link, which does nothing without the game: after a moment, a word on that.
  const open = part('open');
  const deep = `fruitdungeon://open/challenge?c=${code}`;
  if (android) {
    const play = page.dataset.play;
    open.href =
      `intent://open/challenge?c=${code}#Intent;scheme=fruitdungeon;package=${app};` +
      `S.browser_fallback_url=${encodeURIComponent(play)};end`;
    open.hidden = false;
  } else if (ios) {
    open.href = deep;
    open.hidden = false;
    open.addEventListener('click', () => {
      setTimeout(() => {
        if (document.visibilityState === 'visible') {
          say({ hint: "Nothing opened? Fruit Dungeon isn't on this phone yet: get it below." });
        }
      }, 1600);
    });
  }

  const copy = part('copy');
  if (navigator.clipboard && window.isSecureContext) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        copy.textContent = 'Copied';
        setTimeout(() => (copy.textContent = 'Copy the link'), 2000);
      } catch {
        copy.hidden = true;
      }
    });
  }
  say({
    hint:
      android || ios
        ? 'Or copy the link, and in the game: Challenges, in the lobby, then Paste a link.'
        : 'Fruit Dungeon is a game for phones: open this link on yours. Or copy it, and in ' +
          'the game: Challenges, in the lobby, then Paste a link.',
  });

  // Which fruit, and which level: the bytes of the code, as the game writes
  // them. Anything unexpected (a newer game, an old browser) leaves the page
  // as it is: the game itself says what it makes of the link.
  const subtle = window.crypto && crypto.subtle;
  if (!subtle) return;
  const sha256 = async (bytes) => new Uint8Array(await subtle.digest('SHA-256', bytes));
  let bytes;
  try {
    const base64 = code.replace(/-/g, '+').replace(/_/g, '/');
    bytes = Uint8Array.from(atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4)), (c) =>
      c.charCodeAt(0),
    );
  } catch {
    return;
  }
  (async () => {
    const body = bytes.subarray(0, bytes.length - 2);
    const check = await sha256(body);
    if (bytes.length < 8 || check[0] !== bytes[bytes.length - 2] || check[1] !== bytes[bytes.length - 1]) {
      say({
        title: 'This link looks cut short',
        text: 'Part of it went missing on the way. Ask your friend to send it again.',
        hint: '',
        get: "It's free.",
      });
      open.hidden = true;
      copy.hidden = true;
      return;
    }
    let at = 0;
    const byte = () => {
      if (at >= body.length) throw new RangeError('Past the end');
      return body[at++];
    };
    const skip = (count) => {
      for (let i = 0; i < count; i++) byte();
    };
    const varint = () => {
      let n = 0;
      let scale = 1;
      for (let i = 0; i < 5; i++) {
        const b = byte();
        n += (b % 128) * scale;
        if (b < 128) return n;
        scale *= 128;
      }
      throw new RangeError('A number too long');
    };
    try {
      if (byte() !== 1) return; // the format
      const kind = byte();
      varint(); // the game's version
      byte(); // its bouts' rules
      if (kind === 0) {
        skip(12); // its number, the player's, the bout's seed
        const flags = byte();
        skip(flags & 4 ? 6 : 3); // the dungeon, and a side area
        byte(); // the ripeness
      } else if (kind === 1) {
        skip(9); // the challenge's number, the player's, how it ended
      } else {
        return;
      }
      const hash = byte() * 65536 + byte() * 256 + byte();
      const level = varint();
      let fruit;
      for (const name of Object.keys(fruits)) {
        const d = await sha256(new TextEncoder().encode(name));
        if ((d[0] * 256 + d[1]) * 256 + d[2] === hash) fruit = name;
      }
      if (!fruit) return;
      const picture = part('fruit');
      picture.src = `/assets/art/fruits/${fruit}.svg`;
      picture.alt = fruits[fruit];
      if (kind === 0) {
        say({
          kind: 'A challenge',
          title: `Can your fruit beat this ${fruits[fruit]}?`,
          text:
            `A friend's ${fruits[fruit]}, level ${level}, is waiting for one of your winning ` +
            'fruits. Open it in Fruit Dungeon, pick a fruit, and watch the bout.',
        });
      } else {
        say({
          kind: 'An answer',
          title: 'Your friend took your challenge on',
          text:
            `Their ${fruits[fruit]}, level ${level}, fought yours. Open it in Fruit Dungeon ` +
            'to watch the very bout they saw.',
        });
      }
    } catch {
      // A code cut short in a way the check missed: the page stays as it is.
    }
  })();
})();
