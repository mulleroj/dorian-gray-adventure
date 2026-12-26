export const FATE_LABELS = {
  sibylOutcome: {
    label: ["Osud Sibyl", "Sibyl's fate"],
    values: { "dead-canonical": ["Sibyl zemřela (kanonická větev)", "Sibyl died (canonical branch)"], "alive-estranged": ["Sibyl žije, vztah skončil", "Sibyl is alive; the relationship has ended"], "alive-together": ["Sibyl žije, vztah pokračuje s hranicemi", "Sibyl is alive; the relationship continues with boundaries"] }
  },
  basilOutcome: {
    label: ["Osud Basila", "Basil's fate"],
    values: { "dead-canonical": ["Basil zemřel (kanonická větev)", "Basil died (canonical branch)"], "alive-separated": ["Basil přežil a odešel", "Basil survived and left"], "alive-helping": ["Basil přežil a nabídl omezenou pomoc", "Basil survived and offered limited help"] }
  },
  chapterSixOutcome: {
    label: ["Zakončení", "Ending"],
    values: { "truth-faced": ["Dorian čelí pravdě", "Dorian faces the truth"], "secret-kept": ["Tajemství zůstává skryté", "The secret stays hidden"], "portrait-destroyed": ["Pokus zničit portrét", "The attempt to destroy the portrait"] }
  }
};
