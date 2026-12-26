// Approved A5.2 inner-voice map. English lines only; Czech stays in the production archive.
export const INNER_VOICE_AUDIO_ROOT = "audio/inner-voice/";

export const INNER_VOICE_THOUGHTS = Object.freeze([
  Object.freeze({
    scene: "S05",
    sceneId: "c1-portrait-unveiled",
    chapter: 1,
    file: "01_Innocence.mp3",
    sha256: "095c6aba29535f9913496b278aa97c5ec1688aad69bb2cd3e8a15f3f90cbd586",
    en: "Is that really me? I wish I could stay like this forever.",
    stages: Object.freeze([0]),
    anchors: Object.freeze([
      "The portrait is you — your face, your eyes, the exact expression you wore when you entered. Yet the painted face seems more alive than your own."
    ]),
    condition: Object.freeze({ type: "always" })
  }),
  Object.freeze({
    scene: "S08",
    sceneId: "c2-theatre-lights",
    chapter: 2,
    file: "02_Temptation.mp3",
    sha256: "6394410dd6da4059888f7e04ba1931bcc9c8e4c3d6d6ae94da1896036d93de62",
    en: "What if Henry is right? What if beauty is all that matters?",
    stages: Object.freeze([2]),
    anchors: Object.freeze([
      "Lord Henry's confident voice still shapes the way you watch the room."
    ]),
    condition: Object.freeze({
      type: "all",
      checks: Object.freeze([
        Object.freeze({ type: "choice", id: "listen-to-henry" }),
        Object.freeze({ type: "choice", id: "ask-about-youth" })
      ])
    })
  }),
  Object.freeze({
    scene: "S10",
    sceneId: "c2-many-heroines",
    chapter: 2,
    file: "S10.mp3",
    sha256: "a941ec45ba74e91aa8a985657967b7d2b84816827c179ae7360cf424ce5a86c1",
    en: "Can she see me from there, I wonder?",
    stages: Object.freeze([0, 1, 2]),
    anchors: Object.freeze([
      "Yet between scenes, Sibyl's face is quiet. The woman who leaves the stage is not exactly the woman who entered it."
    ]),
    condition: Object.freeze({ type: "always" })
  }),
  Object.freeze({
    scene: "S13",
    sceneId: "c2-engagement",
    chapter: 2,
    file: "S13.mp3",
    sha256: "7da74b2206c32960acfb908c5b464c761af8e4c7964c309ca5cca185cd0952b0",
    en: "I wasn't ready to let go of her hand.",
    stages: Object.freeze([0, 1, 2]),
    anchors: Object.freeze([
      "Sibyl takes your hand. For a moment, the promise is private again. Then the theatre bell calls everyone back to their places."
    ]),
    condition: Object.freeze({ type: "always" })
  }),
  Object.freeze({
    scene: "S17",
    sceneId: "c3-morning-quiet",
    chapter: 3,
    file: "04_Self_Justification.mp3",
    sha256: "271bb62d627b303361da18839a3c494fbac5a853a1c8cdc09653899ca0180bd3",
    en: "Why should I feel guilty? She made her own choice.",
    stages: Object.freeze([2]),
    anchors: Object.freeze([
      "Sibyl is alive, but distance has become one of the facts of your mornings."
    ]),
    condition: Object.freeze({
      type: "all",
      checks: Object.freeze([
        Object.freeze({ type: "fact", key: "sibylOutcome", value: "alive-estranged" }),
        Object.freeze({ type: "fact", key: "c2FinalResponse", value: "cruel" }),
        Object.freeze({ type: "choice", id: "admire-the-roles" }),
        Object.freeze({ type: "choice", id: "tell-beautiful-story" }),
        Object.freeze({ type: "choice", id: "make-grand-promise" })
      ])
    })
  }),
  Object.freeze({
    scene: "S19",
    sceneId: "c3-basil-questions",
    chapter: 3,
    file: "S19.mp3",
    sha256: "b5bb1dc3e165780dc4d280d21383dc8adbec9c3b42cb7a726e776e0bcef8bd7f",
    en: "I wonder how long I've been holding my breath.",
    stages: Object.freeze([0, 1, 2]),
    anchors: Object.freeze([
      "You hear the covered portrait in the silence between his words. Basil follows your eyes."
    ]),
    condition: Object.freeze({ type: "always" })
  }),
  Object.freeze({
    scene: "S23",
    sceneId: "c3-rules-of-secrecy",
    chapter: 3,
    file: "S23.mp3",
    sha256: "eb42755bd69c17a7769703161857458fc8800c9985e3941af53327b79b1f993f",
    en: "No… It wasn't like that before. Was it?",
    stages: Object.freeze([3]),
    anchors: Object.freeze([
      "For the first time, the image gives back more than a warning. The same Dorian looks from the canvas, but the harmony of the face is reduced. The eyes look harder, the mouth less gentle. A trace of tiredness makes the face look older than it should."
    ]),
    condition: Object.freeze({ type: "always" })
  }),
  Object.freeze({
    scene: "S27",
    sceneId: "c4-the-book-as-habit",
    chapter: 4,
    file: "S27.mp3",
    sha256: "7929caa855b45253ad246603ece699f11e34499e49dd18731976924ba5723385",
    en: "Sometimes I hear those words before I open the book.",
    stages: Object.freeze([3]),
    anchors: Object.freeze([
      "Over the next few years, the book appears in different rooms, evening after evening. Sometimes you read it with attention. Sometimes you open it only to postpone another thought."
    ]),
    condition: Object.freeze({ type: "always" })
  }),
  Object.freeze({
    scene: "S32",
    sceneId: "c4-face-in-mirror",
    chapter: 4,
    file: "S32.mp3",
    sha256: "ac8f5cc8120577ac78b97dd77b514ef807cfb30886760e8444c12b8427fde117",
    en: "Which face would I draw if I could paint?",
    stages: Object.freeze([4]),
    anchors: Object.freeze([
      "You would know that face anywhere. It is your own. Your living face remains young while the painting keeps the history that your appearance refuses to show."
    ]),
    condition: Object.freeze({ type: "always" })
  }),
  Object.freeze({
    scene: "S33",
    sceneId: "c4-later-invitation",
    chapter: 4,
    file: "05_Coldness_R1.mp3",
    sha256: "7fd4d38c155b5b82d4b0d913fcd5d7806f4959f4b52308f471cb9a2c39e43a64",
    en: "They still see an innocent young man.\nHow little they know.",
    stages: Object.freeze([4]),
    anchors: Object.freeze([
      "Not everybody rejects you. Charm still works, and some people prefer the beauty of the public story to the uncertainty of the private one. But a name has disappeared from one circle, and a place at one table is no longer offered."
    ]),
    condition: Object.freeze({
      type: "all",
      checks: Object.freeze([
        Object.freeze({ type: "profile", value: "pleasure-as-escape" }),
        Object.freeze({ type: "choice", id: "cover-and-return" }),
        Object.freeze({ type: "not", check: Object.freeze({ type: "choice", id: "share-the-evening" }) }),
        Object.freeze({ type: "not", check: Object.freeze({ type: "choice", id: "ask-what-was-seen" }) }),
        Object.freeze({ type: "not", check: Object.freeze({ type: "choice", id: "share-the-music" }) }),
        Object.freeze({ type: "factIn", key: "yellowBookResponse", values: Object.freeze(["accepted", "escape"]) })
      ])
    })
  }),
  Object.freeze({
    scene: "S40",
    sceneId: "c5-basil-sees",
    chapter: 5,
    file: "S40.mp3",
    sha256: "e816fa8798745e29de1e6e04964b105fdb33983e70cc210761775af45246ae00",
    en: "I'm watching his face. I've forgotten to look at mine.",
    stages: Object.freeze([5]),
    anchors: Object.freeze([
      "Disbelief gives way to horror, grief, fear, and concern. For the first time, another person sees the damage you have tried to hide. Basil understands the truth the portrait reveals, but he does not know every hidden detail of your life."
    ]),
    condition: Object.freeze({ type: "always" })
  }),
  Object.freeze({
    scene: "S45",
    sceneId: "c6-after-the-confrontation",
    chapter: 6,
    file: "S45.mp3",
    sha256: "a9dbca908453a3ac04725024075838f2c0aaebc7d374fb3f9d9ee74d67c382b7",
    en: "I'd like to have breakfast with him again.",
    stages: Object.freeze([5]),
    anchors: Object.freeze([
      "Basil is alive and offers limited support. His support is not forgiveness, and it cannot make your choices for you."
    ]),
    condition: Object.freeze({
      type: "all",
      checks: Object.freeze([
        Object.freeze({ type: "fact", key: "basilOutcome", value: "alive-helping" }),
        Object.freeze({ type: "choice", id: "listen-and-answer" }),
        Object.freeze({ type: "not", check: Object.freeze({ type: "profile", value: "pleasure-as-escape" }) })
      ])
    })
  }),
  Object.freeze({
    scene: "S46",
    sceneId: "c6-the-world-has-noticed",
    chapter: 6,
    file: "S46.mp3",
    sha256: "7ada883b1512490dcec4bd5d9594534d2c00dc5496a9485cf31839cc49605c99",
    en: "I never thought I would miss an ordinary conversation.",
    stages: Object.freeze([5]),
    anchors: Object.freeze([
      "The consequence does not stay inside the old schoolroom. An invitation is absent. A conversation ends early. Someone who once leaned close now keeps a careful distance."
    ]),
    condition: Object.freeze({
      type: "not",
      check: Object.freeze({
        type: "all",
        checks: Object.freeze([
          Object.freeze({ type: "fact", key: "basilOutcome", value: "alive-helping" }),
          Object.freeze({ type: "choice", id: "listen-and-answer" }),
          Object.freeze({ type: "not", check: Object.freeze({ type: "profile", value: "pleasure-as-escape" }) })
        ])
      })
    })
  }),
  Object.freeze({
    scene: "S50",
    sceneId: "c6-the-last-proof",
    chapter: 6,
    file: "06_Final_Confrontation.mp3",
    sha256: "e86f8a55494cdb007ac0ad5f46e7435b627c4b4aa37867a28e48f4828e88a9af",
    en: "Can I ever become the man I was before?",
    stages: Object.freeze([6]),
    anchors: Object.freeze([
      "You can name a reason that was not only about you. The image is still worse. A true reason does not undo a long history.",
      "The admission makes the portrait harder to dismiss. Feeling innocent is not the same as becoming different."
    ]),
    condition: Object.freeze({
      type: "all",
      checks: Object.freeze([
        Object.freeze({
          type: "any",
          checks: Object.freeze([
            Object.freeze({ type: "choice", id: "state-the-act-plainly" }),
            Object.freeze({ type: "choice", id: "admit-the-uncertainty" })
          ])
        }),
        Object.freeze({
          type: "any",
          checks: Object.freeze([
            Object.freeze({ type: "choice", id: "protect-her-dignity" }),
            Object.freeze({ type: "choice", id: "protect-my-image" })
          ])
        })
      ])
    })
  })
]);

export const INNER_VOICE_SCENE_IDS = Object.freeze(INNER_VOICE_THOUGHTS.map((thought) => thought.sceneId));

export const SILENT_SCENE_IDS = Object.freeze([
  "c1-opening",
  "c1-basil-studio",
  "c1-henry-arrives",
  "c1-youth-question",
  "c1-hidden-canvas",
  "c1-closing",
  "c2-prince-charming",
  "c2-tell-basil-henry",
  "c2-offstage-sibyl",
  "c2-final-performance",
  "c2-backstage-choice",
  "c2-the-morning-after",
  "c3-basil-arrives",
  "c3-behind-the-screen",
  "c3-the-expression",
  "c3-the-old-schoolroom",
  "c3-henrys-note",
  "c3-the-book-on-the-table",
  "c4-years-begin",
  "c4-house-open",
  "c4-whispers",
  "c4-chosen-pleasure",
  "c4-locked-room-again",
  "c4-threshold",
  "c5-fog-at-the-door",
  "c5-what-people-say",
  "c5-answer-basil",
  "c5-show-you-the-truth",
  "c5-the-locked-room",
  "c5-basil-asks-for-change",
  "c5-after-the-truth",
  "c5-final-response",
  "c5-after-the-door",
  "c6-a-new-life",
  "c6-the-good-act",
  "c6-the-test-of-motive",
  "c6-what-it-shows",
  "c6-the-final-choice",
  "c6-what-remains"
]);

export function thoughtBySceneId(sceneId) {
  return INNER_VOICE_THOUGHTS.find((thought) => thought.sceneId === sceneId) ?? null;
}

export function thoughtAudioSrc(thought) {
  return INNER_VOICE_AUDIO_ROOT + thought.file;
}
